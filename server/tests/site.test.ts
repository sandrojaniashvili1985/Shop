import { beforeEach, describe, expect, it } from 'vitest';
import { ensureAdmin, lockDemoAdmin } from '../src/lib/bootstrap';
import { pageMeta, renderPage } from '../src/modules/seo/seo.routes';
import { api, loginAs } from './helpers/app';
import { prisma, resetDb } from './helpers/db';
import { createAdmin, createProduct, createUser, seedCatalog } from './helpers/factories';

describe('languages and search engines', () => {
  let product: Awaited<ReturnType<typeof createProduct>>;
  beforeEach(async () => {
    await resetDb();
    const { categories, acme } = await seedCatalog();
    product = await createProduct({ name: 'Desk "Oslo" <b>', categoryId: categories.fashion.id, brandId: acme.id });
    await prisma.product.update({ where: { id: product.id }, data: { nameKa: 'მაგიდა', shortDescriptionKa: 'ხის მაგიდა' } });
    await prisma.category.update({ where: { id: categories.fashion.id }, data: { nameKa: 'მოდა' } });
  });

  it('answers in the visitor’s language and falls back to the main text', async () => {
    const url = `/api/products/${product.slug}`;
    const ka = await api().get(url).set('Accept-Language', 'ka');
    expect(ka.body).toMatchObject({ name: 'მაგიდა', shortDescription: 'ხის მაგიდა', category: { name: 'მოდა' } });
    expect(ka.body.description).toBe(product.description);
    expect(ka.body.nameKa).toBeUndefined();
    const en = await api().get(url).set('Accept-Language', 'en');
    expect(en.body).toMatchObject({ name: product.name, category: { name: 'Fashion' } });
    expect(en.headers.vary).toContain('Accept-Language');
  });

  it('searches in both languages', async () => {
    for (const q of ['მაგიდ', 'desk']) {
      expect((await api().get(`/api/products?q=${encodeURIComponent(q)}`)).body.total).toBe(1);
    }
  });

  it('lets administrators edit both languages separately', async () => {
    await createAdmin({ email: 'admin@example.com' });
    const admin = await loginAs('admin@example.com');
    const res = await admin.get(`/api/admin/products/${product.id}`).set('Accept-Language', 'ka');
    expect(res.body).toMatchObject({ name: product.name, nameKa: 'მაგიდა' });
    const created = await admin.post('/api/admin/categories').send({ name: 'Books', nameKa: 'წიგნები', sortOrder: 0 });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'Books', nameKa: 'წიგნები', sortOrder: 0 });
  });

  it('serves robots.txt and a sitemap of active products', async () => {
    const robots = await api().get('/robots.txt');
    expect(robots.headers['content-type']).toContain('text/plain');
    expect(robots.text).toContain('Sitemap: http://localhost:5173/sitemap.xml');
    expect((await api().get('/sitemap.xml')).text).toContain(`/product/${product.slug}</loc>`);
    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
    expect((await api().get('/sitemap.xml')).text).not.toContain(product.slug);
  });

  it('puts escaped product tags into the page', async () => {
    await prisma.product.update({ where: { id: product.id }, data: { nameKa: null } });
    const template = '<head><meta\n name="description"\n content="old" /><title>Old</title></head>';
    const route = `/product/${product.slug}`;
    const html = renderPage(template, route, await pageMeta(route));
    expect(html).toContain('<title>Desk &#34;Oslo&#34; &#60;b&#62; · ');
    expect(html).toContain(`content="http://localhost:5173/uploads/${product.slug}-1.jpg"`);
    expect(html).not.toContain('old');
    expect(await pageMeta('/product/nope')).toMatchObject({ status: 404 });
    expect(await pageMeta('/product/%E0%A4%A')).toMatchObject({ status: 404 });
    expect(await pageMeta('/shop')).toMatchObject({ status: 200, type: 'website' });
  });
});

describe('administrator accounts', () => {
  beforeEach(resetDb);

  it('creates the configured administrator once and never changes an existing user', async () => {
    await ensureAdmin('owner@example.com', 'short');
    expect(await prisma.user.count()).toBe(0);
    await ensureAdmin('owner@example.com', 'LongEnough123');
    await loginAs('owner@example.com', 'LongEnough123');
    await ensureAdmin('owner@example.com', 'AnotherPass123');
    await loginAs('owner@example.com', 'LongEnough123');
    expect(await prisma.user.count()).toBe(1);
  });

  it('locks the demo administrator only when another one exists and the password is still the published one', async () => {
    await createUser({ email: 'admin@shop.dev', password: 'Admin123!', role: 'ADMIN' });
    await lockDemoAdmin();
    await loginAs('admin@shop.dev', 'Admin123!');
    await createAdmin({ email: 'owner@example.com' });
    await lockDemoAdmin();
    await expect(loginAs('admin@shop.dev', 'Admin123!')).rejects.toThrow('401');
    expect(await prisma.user.findUniqueOrThrow({ where: { email: 'admin@shop.dev' } })).toMatchObject({ role: 'USER' });
  });

  it('leaves the demo administrator alone after its password was changed', async () => {
    await createUser({ email: 'admin@shop.dev', password: 'MyOwnPass123', role: 'ADMIN' });
    await createAdmin({ email: 'owner@example.com' });
    await lockDemoAdmin();
    expect(await prisma.user.findUniqueOrThrow({ where: { email: 'admin@shop.dev' } })).toMatchObject({ role: 'ADMIN' });
  });
});
