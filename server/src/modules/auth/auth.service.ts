import type { ChangePasswordInput, LoginInput, RegisterInput, ResetPasswordInput } from '@shop/shared';
import { env, isProduction } from '../../config/env';
import { REFRESH_TOKEN_TTL_MS } from '../../lib/cookies';
import { randomToken, sha256 } from '../../lib/crypto';
import { AppError, badRequest, conflict, unauthorized } from '../../lib/errors';
import { signAccessToken } from '../../lib/jwt';
import { currentLocale } from '../../lib/lang';
import { toUser } from '../../lib/mappers';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { emailPasswordReset } from '../notifications/emails';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export interface Session {
  user: ReturnType<typeof toUser>;
  accessToken: string;
  refreshToken: string;
}

async function issueSession(user: Parameters<typeof toUser>[0]): Promise<Session> {
  const refreshToken = randomToken(48);
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS) },
  });
  return { user: toUser(user), accessToken: signAccessToken(user), refreshToken };
}

export async function register(input: RegisterInput): Promise<Session> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict('An account with this email already exists');
  const user = await prisma.user.create({
    data: {
      email,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      passwordHash: await hashPassword(input.password),
    },
  });
  return issueSession(user);
}

export async function login(input: LoginInput): Promise<Session> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }
  return issueSession(user);
}

export async function logout(refreshToken: string | undefined) {
  if (!refreshToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function refresh(refreshToken: string | undefined): Promise<Session> {
  if (!refreshToken) throw unauthorized('No refresh token');
  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
  if (!record) throw unauthorized('Invalid refresh token');

  if (record.revokedAt) {
    // A rotated-out token is being replayed: assume theft and kill every session of this user.
    await prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, 'Refresh token reuse detected. Please sign in again.', 'TOKEN_REUSE');
  }
  if (record.expiresAt <= new Date()) throw unauthorized('Session expired. Please sign in again.');

  const { count } = await prisma.refreshToken.updateMany({
    where: { id: record.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) throw unauthorized('Invalid refresh token');

  const user = await prisma.user.findUnique({ where: { id: record.userId } });
  if (!user) throw unauthorized('Invalid refresh token');
  return issueSession(user);
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  return toUser(user);
}

export const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, you will receive a password reset link shortly.';

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { message: FORGOT_PASSWORD_MESSAGE };

  const token = randomToken(32);
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
  });
  const resetUrl = `${env.CLIENT_ORIGIN}/reset-password?token=${encodeURIComponent(token)}`;

  emailPasswordReset(user.email, resetUrl, currentLocale());
  if (isProduction) return { message: FORGOT_PASSWORD_MESSAGE };
  return { message: FORGOT_PASSWORD_MESSAGE, devResetUrl: resetUrl };
}

export async function resetPassword(input: ResetPasswordInput) {
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(input.token) } });
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw badRequest('This reset link is invalid or has expired', undefined, 'INVALID_RESET_TOKEN');
  }
  const passwordHash = await hashPassword(input.password);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: now },
    });
    if (count === 0) throw badRequest('This reset link is invalid or has expired', undefined, 'INVALID_RESET_TOKEN');
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
    await tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: now } });
  });
  return { message: 'Your password has been reset. You can now sign in.' };
}

/** Signs the user out everywhere else and returns a fresh session for the current device. */
export async function changePassword(userId: string, input: ChangePasswordInput): Promise<Session> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw badRequest('Current password is incorrect', { currentPassword: ['Current password is incorrect'] });
  }
  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  return issueSession(user);
}
