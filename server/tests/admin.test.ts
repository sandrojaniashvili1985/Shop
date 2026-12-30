import { existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { computeOrderTotals, ORDER_STATUSES } from '@shop/shared';
import { prisma, resetDb } from './helpers/db';
import { createAdmin, createProduct, createUser, seedCatalog } from './helpers/factories';
import { api, loginAs, validCheckout } from './helpers/app';
import { UPLOADS_DIR } from '../src/lib/paths';

async function setup() {
  const catalog = await seedCatalog();
  const admin = await createAdmin({ email: 'admin@example.com' });
  const user = await createUser({ email: 'user@example.com' });
  return { ...catalog, admin, user };
}

const productInput = (f: Awaited<ReturnType<typeof setup>>, extra: Record<string, unknown> = {}) => ({
  name: 'Fancy Chair',
  slug: '',
  shortDescription: 'Comfy',
  description: 'A really comfortable chair for your home.',
  price: 120,
  compareAtPrice: 150,
  stock: 99,
  categoryId: f.categories.fashion.id,
  brandId: f.acme.id,
  isFeatured: true,
  isActive: true,
  images: ['/uploads/a.jpg', '/uploads/b.jpg'],
  specs: [{ key: 'Width', value: '60cm' }],
  variants: [
    { color: 'Red', colorHex: '#ff0000', size: '', stock: 3 },
    { color: 'Blue', colorHex: '', size: 'L', stock: 4 },
  ],
  ...extra,
});

describe('admin', () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    await resetDb();
    f = await setup();
  });

  it('rejects anonymous (401) and non-admin users (403)', async () => {
    expect((await api().get('/api/admin/stats')).status).toBe(401);
    const agent = await loginAs(f.user.email);
    expect((await agent.get('/api/admin/stats')).status).toBe(403);
    expect((await agent.post('/api/admin/products').send({})).status).toBe(403);
  });

  it('creates products with an auto slug, generated SKUs and variant stock sum', async () => {
    const admin = await loginAs(f.admin.email);
    const res = await admin.post('/api/admin/products').send(productInput(f));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Fancy Chair',
      slug: 'fancy-chair',
      stock: 7,
      price: 120,
      compareAtPrice: 150,
      categoryId: f.categories.fashion.id,
      brandId: f.acme.id,
      hasVariants: true,
      specs: [{ key: 'Width', value: '60cm' }],
    });
    expect(res.body.images.map((i: { url: string }) => i.url)).toEqual(['/uploads/a.jpg', '/uploads/b.jpg']);
    expect(res.body.variants).toHaveLength(2);
    for (const v of res.body.variants) expect(v.sku).toMatch(/^[A-Z0-9]+-[A-Z0-9]{6}$/);

    const second = await admin.post('/api/admin/products').send(productInput(f, { variants: [], stock: 5 }));
    expect(second.body).toMatchObject({ slug: 'fancy-chair-2', stock: 5, hasVariants: false });

    const taken = await admin.post('/api/admin/products').send(productInput(f, { slug: 'fancy-chair' }));
    expect(taken.status).toBe(409);

    const invalid = await admin.post('/api/admin/products').send({ ...productInput(f), price: -1, images: [] });
    expect(invalid.status).toBe(400);
    expect(Object.keys(invalid.body.details)).toEqual(expect.arrayContaining(['price', 'images']));

    // Update keeps the passed variant id, drops the other and adds a new one.
    const keep = res.body.variants.find((v: { color: string }) => v.color === 'Red');
    const updated = await admin.put(`/api/admin/products/${res.body.id}`).send(
      productInput(f, {
        name: 'Fancy Chair v2',
        images: ['/uploads/c.jpg'],
        variants: [
          { id: keep.id, color: 'Red', colorHex: '#ff0000', size: '', stock: 10 },
          { color: 'Green', size: 'S', stock: 1 },
        ],
      }),
    );
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ name: 'Fancy Chair v2', slug: 'fancy-chair', stock: 11 });
    expect(updated.body.images.map((i: { url: string }) => i.url)).toEqual(['/uploads/c.jpg']);
    expect(updated.body.variants.map((v: { id: string }) => v.id)).toContain(keep.id);
    expect(updated.body.variants).toHaveLength(2);

    const list = await admin.get('/api/admin/products?q=fancy&status=active');
    expect(list.body.total).toBe(2);
    expect(list.body.items[0]).toMatchObject({ category: 'Fashion', brand: 'Acme' });

    expect((await admin.delete(`/api/admin/products/${second.body.id}`)).status).toBe(204);
    expect(await prisma.product.findUnique({ where: { id: second.body.id } })).toBeNull();
  });

  it('updates order status (restocking on cancel) and soft-deletes ordered products', async () => {
    const product = await createProduct({ name: 'Desk', categoryId: f.categories.fashion.id, brandId: f.acme.id, price: 80, stock: 4 });
    const buyer = await loginAs(f.user.email);
    const order = await buyer.post('/api/orders').send(validCheckout([{ productId: product.id, quantity: 2 }]));
    expect(order.status).toBe(201);

    const admin = await loginAs(f.admin.email);
    const shipped = await admin.patch(`/api/admin/orders/${order.body.id}/status`).send({ status: 'SHIPPED' });
    expect(shipped.status).toBe(200);
    expect(shipped.body).toMatchObject({ status: 'SHIPPED', customer: { email: 'user@example.com' } });

    const cancelled = await admin.patch(`/api/admin/orders/${order.body.id}/status`).send({ status: 'CANCELLED' });
    expect(cancelled.body.status).toBe('CANCELLED');
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(4);

    const listed = await admin.get(`/api/admin/orders?q=${order.body.orderNumber}&status=CANCELLED`);
    expect(listed.body.total).toBe(1);
    expect(listed.body.items[0].customer.email).toBe('user@example.com');

    expect((await admin.patch(`/api/admin/orders/${order.body.id}/status`).send({ status: 'NOPE' })).status).toBe(400);

    expect((await admin.delete(`/api/admin/products/${product.id}`)).status).toBe(204);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).isActive).toBe(false);
  });

  it('manages user roles but not your own', async () => {
    const admin = await loginAs(f.admin.email);
    const own = await admin.patch(`/api/admin/users/${f.admin.id}/role`).send({ role: 'USER' });
    expect(own.status).toBe(400);
    const res = await admin.patch(`/api/admin/users/${f.user.id}/role`).send({ role: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: f.user.id, role: 'ADMIN', orderCount: 0, totalSpent: 0 });

    const users = await admin.get('/api/admin/users?q=user@');
    expect(users.body.items.map((u: { email: string }) => u.email)).toEqual(['user@example.com']);
  });

  it('manages categories with cycle prevention and delete protection', async () => {
    const admin = await loginAs(f.admin.email);
    const flat = await admin.get('/api/admin/categories');
    expect(flat.body).toHaveLength(5);
    expect(flat.body.every((c: { children: unknown[] }) => c.children.length === 0)).toBe(true);

    const cycle = await admin
      .put(`/api/admin/categories/${f.categories.electronics.id}`)
      .send({ name: 'Electronics', slug: 'electronics', parentId: f.categories.smartphones.id, sortOrder: 1 });
    expect(cycle.status).toBe(400);

    const created = await admin.post('/api/admin/categories').send({ name: 'Home & Garden', sortOrder: 3 });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ slug: 'home-and-garden', parentId: null, productCount: 0 });

    expect((await admin.delete(`/api/admin/categories/${f.categories.phones.id}`)).status).toBe(409);
    await createProduct({ categoryId: created.body.id, brandId: f.acme.id });
    expect((await admin.delete(`/api/admin/categories/${created.body.id}`)).status).toBe(409);
    expect((await admin.delete(`/api/admin/categories/${f.categories.laptops.id}`)).status).toBe(204);

    const brand = await admin.post('/api/admin/brands').send({ name: 'New Brand' });
    expect(brand.body).toMatchObject({ slug: 'new-brand', productCount: 0 });
    expect((await admin.post('/api/admin/brands').send({ name: 'new brand' })).status).toBe(409);
    expect((await admin.delete(`/api/admin/brands/${f.acme.id}`)).status).toBe(409);
    expect((await admin.delete(`/api/admin/brands/${brand.body.id}`)).status).toBe(204);
  });

  it('manages coupons, reviews and messages', async () => {
    const admin = await loginAs(f.admin.email);
    const coupon = await admin
      .post('/api/admin/coupons')
      .send({ code: 'spring', type: 'PERCENT', value: 15, minSubtotal: null, isActive: true, expiresAt: '2099-01-01' });
    expect(coupon.status).toBe(201);
    expect(coupon.body).toMatchObject({ code: 'SPRING', value: 15, usageCount: 0, expiresAt: '2099-01-01T00:00:00.000Z' });
    expect((await admin.post('/api/admin/coupons').send({ code: 'SPRING', type: 'FIXED', value: 1, isActive: true })).status).toBe(409);
    expect((await admin.get('/api/admin/coupons')).body).toHaveLength(1);

    const product = await createProduct({ categoryId: f.categories.fashion.id, brandId: f.acme.id });
    const review = await prisma.review.create({
      data: { productId: product.id, userId: f.user.id, rating: 2, title: 'Meh', comment: 'Not what I expected at all.' },
    });
    const hidden = await admin.patch(`/api/admin/reviews/${review.id}`).send({ isApproved: false });
    expect(hidden.body).toMatchObject({ isApproved: false, product: { id: product.id }, user: { email: 'user@example.com' } });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).toMatchObject({ reviewCount: 0, ratingAvg: 0 });
    expect((await admin.get('/api/admin/reviews?status=pending')).body.total).toBe(1);
    await admin.patch(`/api/admin/reviews/${review.id}`).send({ isApproved: true });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).toMatchObject({ reviewCount: 1, ratingAvg: 2 });

    await api().post('/api/contact').send({ name: 'Al', email: 'al@example.com', subject: 'Help', message: 'Where is my parcel?' });
    const messages = await admin.get('/api/admin/messages');
    expect(messages.body.total).toBe(1);
    const read = await admin.patch(`/api/admin/messages/${messages.body.items[0].id}/read`);
    expect(read.body.isRead).toBe(true);
  });

  it('uploads images', async () => {
    const admin = await loginAs(f.admin.email);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    );
    const res = await admin.post('/api/admin/uploads').attach('image', png, { filename: 'pixel.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/.+\.png$/);
    const file = path.join(UPLOADS_DIR, path.basename(res.body.url));
    expect(existsSync(file)).toBe(true);
    const served = await api().get(res.body.url);
    expect(served.status).toBe(200);
    unlinkSync(file);

    const text = await admin
      .post('/api/admin/uploads')
      .attach('image', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(text.status).toBe(400);
  });

  it('returns stats in the expected shape', async () => {
    const product = await createProduct({ name: 'Widget', categoryId: f.categories.fashion.id, brandId: f.acme.id, price: 100, stock: 3 });
    const buyer = await loginAs(f.user.email);
    await buyer.post('/api/orders').send(validCheckout([{ productId: product.id, quantity: 1 }]));

    const admin = await loginAs(f.admin.email);
    const res = await admin.get('/api/admin/stats?range=7');
    expect(res.status).toBe(200);
    const stats = res.body;
    expect(stats.salesByDay).toHaveLength(7);
    expect(stats.salesByDay[6].date).toBe(new Date().toISOString().slice(0, 10));
    expect(stats.orders).toBe(1);
    expect(stats.ordersChange).toBe(100);
    expect(stats.customers).toBe(1);
    expect(stats.revenue).toBe(computeOrderTotals({ subtotal: 100 }).total);
    expect(stats.averageOrderValue).toBe(stats.revenue);
    expect(Object.keys(stats.ordersByStatus).sort()).toEqual([...ORDER_STATUSES].sort());
    expect(stats.ordersByStatus.PENDING).toBe(1);
    expect(stats.lowStock[0]).toMatchObject({ id: product.id, stock: 2 });
    expect(stats.recentOrders).toHaveLength(1);
    expect(stats.topProducts[0]).toMatchObject({ id: product.id, soldCount: 1, revenue: 100 });
    expect((await admin.get('/api/admin/stats?range=5')).status).toBe(400);
  });
});
