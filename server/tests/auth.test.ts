import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { testOutbox } from '../src/lib/email';
import { prisma, resetDb } from './helpers/db';
import { createUser, DEFAULT_PASSWORD } from './helpers/factories';
import { api, cookieValue, getApp } from './helpers/app';

const registration = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'Ada@Example.com',
  password: 'Secret123',
  confirmPassword: 'Secret123',
  acceptTerms: true,
};

describe('auth', () => {
  beforeEach(resetDb);

  it('registers, sets auth cookies and /me returns the user', async () => {
    const agent = request.agent(getApp());
    const res = await agent.post('/api/auth/register').send(registration);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ada@example.com', firstName: 'Ada', role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('access_token=') && c.includes('HttpOnly') && c.includes('Path=/;'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refresh_token=') && c.includes('Path=/api/auth'))).toBe(true);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ada@example.com');

    const dup = await api().post('/api/auth/register').send(registration);
    expect(dup.status).toBe(409);
  });

  it('returns 401 for /me without cookies and for a wrong password', async () => {
    await createUser({ email: 'bob@example.com' });
    expect((await api().get('/api/auth/me')).status).toBe(401);
    const res = await api().post('/api/auth/login').send({ email: 'bob@example.com', password: 'WrongPass1' });
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalid email or password/i);
    const ok = await api().post('/api/auth/login').send({ email: 'BOB@example.com', password: DEFAULT_PASSWORD });
    expect(ok.status).toBe(200);
  });

  it('returns the validation error shape', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ ...registration, email: 'nope', confirmPassword: 'Different1' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message).toEqual(expect.any(String));
    expect(res.body.details.email).toEqual(expect.arrayContaining([expect.any(String)]));
    expect(res.body.details.confirmPassword).toEqual(['Passwords do not match']);
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const agent = request.agent(getApp());
    const reg = await agent.post('/api/auth/register').send(registration);
    const original = cookieValue(reg.headers['set-cookie'], 'refresh_token')!;
    expect(original).toBeTruthy();

    const refreshed = await agent.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.user.email).toBe('ada@example.com');
    const rotated = cookieValue(refreshed.headers['set-cookie'], 'refresh_token');
    expect(rotated).toBeTruthy();
    expect(rotated).not.toBe(original);

    // Replaying the old token revokes every session of the user.
    const replay = await api().post('/api/auth/refresh').set('Cookie', `refresh_token=${original}`);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('TOKEN_REUSE');
    const active = await prisma.refreshToken.count({ where: { revokedAt: null } });
    expect(active).toBe(0);

    const afterReuse = await agent.post('/api/auth/refresh');
    expect(afterReuse.status).toBe(401);
  });

  it('logout revokes the refresh token and clears cookies', async () => {
    const agent = request.agent(getApp());
    await agent.post('/api/auth/register').send(registration);
    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
  });

  it('runs the forgot/reset password flow', async () => {
    await createUser({ email: 'reset@example.com' });
    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });
    const known = await api().post('/api/auth/forgot-password').send({ email: 'reset@example.com' });
    expect(unknown.status).toBe(200);
    expect(known.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
    expect(unknown.body.devResetUrl).toBeUndefined();
    expect(known.body.devResetUrl).toMatch(/^http:\/\/localhost:5173\/reset-password\?token=/);

    expect(testOutbox.filter((e) => e.to === 'nobody@example.com')).toHaveLength(0);
    const email = testOutbox.find((e) => e.to === 'reset@example.com')!;
    expect(email.subject).toBe('პაროლის აღდგენა');
    expect(email.text).toContain(known.body.devResetUrl);

    const token = new URL(known.body.devResetUrl).searchParams.get('token')!;
    const reset = await api()
      .post('/api/auth/reset-password')
      .send({ token, password: 'BrandNew123', confirmPassword: 'BrandNew123' });
    expect(reset.status).toBe(200);

    const reused = await api()
      .post('/api/auth/reset-password')
      .send({ token, password: 'Another123', confirmPassword: 'Another123' });
    expect(reused.status).toBe(400);

    expect((await api().post('/api/auth/login').send({ email: 'reset@example.com', password: DEFAULT_PASSWORD })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: 'reset@example.com', password: 'BrandNew123' })).status).toBe(200);
  });

  it('changes the password when the current one is correct', async () => {
    const agent = request.agent(getApp());
    await agent.post('/api/auth/register').send(registration);
    const wrong = await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: 'Nope12345', newPassword: 'Changed123', confirmPassword: 'Changed123' });
    expect(wrong.status).toBe(400);
    const ok = await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: 'Secret123', newPassword: 'Changed123', confirmPassword: 'Changed123' });
    expect(ok.status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email: 'ada@example.com', password: 'Changed123' })).status).toBe(200);
  });

  it('signs out other devices when the password changes, but not this one', async () => {
    const here = request.agent(getApp());
    await here.post('/api/auth/register').send(registration);
    const elsewhere = await api().post('/api/auth/login').send({ email: 'ada@example.com', password: 'Secret123' });
    const stolen = cookieValue(elsewhere.headers['set-cookie'], 'refresh_token')!;

    await here
      .post('/api/auth/change-password')
      .send({ currentPassword: 'Secret123', newPassword: 'Changed123', confirmPassword: 'Changed123' })
      .expect(200);
    expect((await here.post('/api/auth/refresh')).status).toBe(200);
    expect((await api().post('/api/auth/refresh').set('Cookie', `refresh_token=${stolen}`)).status).toBe(401);
  });
});

describe('account', () => {
  beforeEach(resetDb);

  it('updates profile and manages addresses with a single default', async () => {
    const agent = request.agent(getApp());
    await agent.post('/api/auth/register').send(registration);

    const profile = await agent.patch('/api/users/me').send({ firstName: 'Augusta', lastName: 'King', phone: '+44 20 7946 0000' });
    expect(profile.status).toBe(200);
    expect(profile.body).toMatchObject({ firstName: 'Augusta', phone: '+44 20 7946 0000' });

    const address = {
      fullName: 'Ada King',
      phone: '+44 20 7946 0000',
      line1: '1 Downing Street',
      city: 'London',
      state: 'London',
      postalCode: 'SW1A 2AA',
      country: 'United Kingdom',
    };
    const first = await agent.post('/api/users/me/addresses').send(address);
    expect(first.body.isDefault).toBe(true);
    const second = await agent.post('/api/users/me/addresses').send({ ...address, label: 'Work' });
    expect(second.body.isDefault).toBe(false);

    const list = await agent.post(`/api/users/me/addresses/${second.body.id}/default`);
    expect(list.body.map((a: { id: string }) => a.id)).toEqual([second.body.id, first.body.id]);

    expect((await agent.delete(`/api/users/me/addresses/${second.body.id}`)).status).toBe(204);
    const remaining = await agent.get('/api/users/me/addresses');
    expect(remaining.body).toHaveLength(1);
    expect(remaining.body[0]).toMatchObject({ id: first.body.id, isDefault: true });
  });
});

describe('misc', () => {
  beforeEach(resetDb);

  it('health, newsletter idempotency, contact and unknown routes', async () => {
    expect((await api().get('/api/health')).body).toEqual({ status: 'ok' });
    const first = await api().post('/api/newsletter').send({ email: 'news@example.com' });
    expect([200, 201]).toContain(first.status);
    const again = await api().post('/api/newsletter').send({ email: 'NEWS@example.com' });
    expect(again.status).toBe(200);
    expect(again.body.message).toMatch(/already/i);

    const contact = await api()
      .post('/api/contact')
      .send({ name: 'Jo', email: 'jo@example.com', subject: 'Hello', message: 'I have a question about my order.' });
    expect(contact.status).toBe(201);
    expect(await prisma.contactMessage.count()).toBe(1);
    expect(testOutbox.at(-1)).toMatchObject({ to: 'shop@example.com', replyTo: 'jo@example.com' });

    const missing = await api().get('/api/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.message).toEqual(expect.any(String));
  });
});
