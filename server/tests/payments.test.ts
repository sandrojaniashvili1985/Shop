import { beforeEach, describe, expect, it, vi } from 'vitest';
// Must run before the server's configuration is loaded.
const bank = await vi.hoisted(async () => (await import('./helpers/fakeBank')).startFakeBank());

import { testOutbox } from '../src/lib/email';
import { closeExpiredPayments } from '../src/modules/payments/payments.service';
import { api, loginAs, validCheckout } from './helpers/app';
import { prisma, resetDb } from './helpers/db';
import { createAdmin, createProduct, createUser, seedCatalog } from './helpers/factories';

const HOUR = 3_600_000;

describe('payments', () => {
  let lamp: Awaited<ReturnType<typeof createProduct>>;
  let buyer: Awaited<ReturnType<typeof loginAs>>;

  beforeEach(async () => {
    await resetDb();
    bank.payments.clear();
    bank.refunds.length = 0;
    bank.down = false;
    testOutbox.length = 0;
    const { categories, acme } = await seedCatalog();
    lamp = await createProduct({ name: 'Lamp', categoryId: categories.fashion.id, brandId: acme.id, price: 40, stock: 5 });
    await createUser({ email: 'buyer@example.com' });
    buyer = await loginAs('buyer@example.com');
  });

  const checkout = (extra: object = {}) => validCheckout([{ productId: lamp.id, quantity: 2 }], { paymentMethod: 'CARD', ...extra });
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: lamp.id } })).stock;
  const stored = (id: string) => prisma.order.findUniqueOrThrow({ where: { id } });
  const notify = (p = bank.last(), signature?: string) => {
    const c = bank.callback(p);
    return api()
      .post('/api/payments/bog/callback')
      .set('Content-Type', 'application/json')
      .set('Callback-Signature', signature ?? c.signature)
      .send(c.body);
  };

  it('lists the available methods', async () => {
    expect((await api().get('/api/payments/options')).body).toEqual({ methods: ['CARD', 'INSTALLMENT', 'COD'], installmentClientId: 'shop' });
  });

  it('sends the customer to the bank and confirms the order only after the payment', async () => {
    await buyer.post('/api/cart/items').send({ productId: lamp.id, quantity: 2 });
    const res = await buyer.post('/api/orders').send(checkout());
    expect(res.status).toBe(201);
    const p = bank.last();
    expect(res.body).toMatchObject({ paymentMethod: 'CARD', paymentStatus: 'PENDING', redirectUrl: `https://payment.bog.ge/?order_id=${p.id}` });
    expect(p.request).toMatchObject({
      external_order_id: res.body.id,
      callback_url: 'http://localhost:5173/api/payments/bog/callback',
      payment_method: ['card'],
      purchase_units: { total_amount: res.body.total, currency: 'GEL', basket: [{ description: 'Lamp', quantity: 2, unit_price: 40 }] },
    });
    expect(p.request.config).toBeUndefined();
    expect(await stock()).toBe(3);
    expect((await buyer.get('/api/cart')).body).toHaveLength(1);
    expect(testOutbox).toHaveLength(0);

    p.status = 'completed';
    expect((await notify()).status).toBe(200);
    expect((await notify()).status).toBe(200);
    expect(await stored(res.body.id)).toMatchObject({ paymentStatus: 'PAID', status: 'PENDING', paymentLast4: '9893', paymentBrand: 'Mastercard' });
    expect((await buyer.get('/api/cart')).body).toHaveLength(0);
    // One email to the customer and one to the shop, although the bank notified twice.
    expect(testOutbox.map((e) => e.to).sort()).toEqual(['jane@example.com', 'shop@example.com']);

    const cancel = await buyer.post(`/api/orders/${res.body.id}/cancel`);
    expect(cancel.body.code).toBe('ALREADY_PAID');
  });

  it('learns about the payment from the confirmation page when the callback is late', async () => {
    const { body } = await buyer.post('/api/orders').send(checkout());
    bank.last().status = 'completed';
    expect((await buyer.get(`/api/orders/${body.id}`)).body).toMatchObject({ paymentStatus: 'PAID', paymentUrl: null });
  });

  it('ignores callbacks without a valid signature', async () => {
    const { body } = await buyer.post('/api/orders').send(checkout());
    bank.last().status = 'completed';
    expect((await notify(bank.last(), 'AAAA')).status).toBe(401);
    expect((await api().post('/api/payments/bog/callback').send({ body: { order_id: bank.last().id } })).status).toBe(401);
    expect((await stored(body.id)).paymentStatus).toBe('PENDING');
  });

  it('does not trust the callback’s own status, nor a receipt with another amount or currency', async () => {
    const { body } = await buyer.post('/api/orders').send(checkout());
    const p = bank.last();
    const forged = bank.callback(p, 'completed');
    await api().post('/api/payments/bog/callback').set('Content-Type', 'application/json').set('Callback-Signature', forged.signature).send(forged.body).expect(200);
    expect((await stored(body.id)).paymentStatus).toBe('PENDING');

    p.status = 'completed';
    p.amount = '1.00';
    await notify();
    expect((await stored(body.id)).paymentStatus).toBe('PENDING');
    p.amount = body.total.toFixed(2);
    p.currency = 'USD';
    await notify();
    expect((await stored(body.id)).paymentStatus).toBe('PENDING');
  });

  it('releases the stock and keeps the cart when the bank rejects the payment', async () => {
    await buyer.post('/api/cart/items').send({ productId: lamp.id, quantity: 2 });
    const { body } = await buyer.post('/api/orders').send(checkout());
    bank.last().status = 'rejected';
    await notify();
    await notify();
    expect(await stored(body.id)).toMatchObject({ paymentStatus: 'FAILED', status: 'CANCELLED' });
    expect(await stock()).toBe(5);
    expect((await buyer.get('/api/cart')).body).toHaveLength(1);
  });

  it('returns 502 and releases the stock when the bank cannot be reached', async () => {
    bank.down = true;
    const res = await buyer.post('/api/orders').send(checkout());
    expect(res.status).toBe(502);
    expect(res.body.code).toBe('PAYMENT_UNAVAILABLE');
    expect(await stock()).toBe(5);
    expect(await prisma.order.findFirstOrThrow()).toMatchObject({ status: 'CANCELLED', paymentStatus: 'FAILED' });
  });

  it('closes abandoned payments, but not ones the bank is still deciding on', async () => {
    const abandoned = (await buyer.post('/api/orders').send(checkout())).body;
    const deciding = (await buyer.post('/api/orders').send(checkout())).body;
    bank.last().status = 'processing';
    await closeExpiredPayments(new Date());
    expect((await stored(abandoned.id)).status).toBe('PENDING');
    await closeExpiredPayments(new Date(Date.now() + HOUR));
    expect(await stored(abandoned.id)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'FAILED' });
    expect(await stored(deciding.id)).toMatchObject({ status: 'PENDING', paymentStatus: 'PENDING' });
    expect(await stock()).toBe(3);
  });

  it('warns the shop when an order is paid after it was cancelled', async () => {
    const { body } = await buyer.post('/api/orders').send(checkout());
    await buyer.post(`/api/orders/${body.id}/cancel`).expect(200);
    expect(await stock()).toBe(5);
    bank.last().status = 'completed';
    await notify();
    expect(await stored(body.id)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'PAID' });
    expect(await stock()).toBe(5);
    expect(testOutbox.at(-1)).toMatchObject({ to: 'shop@example.com', subject: expect.stringContaining('გადახდილია') });
  });

  it('passes the chosen instalment plan to the bank', async () => {
    const missing = await buyer.post('/api/orders').send(checkout({ paymentMethod: 'INSTALLMENT' }));
    expect(missing.status).toBe(400);
    const res = await buyer.post('/api/orders').send(checkout({ paymentMethod: 'INSTALLMENT', installment: { month: 12, discountCode: 'ZERO' } }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ paymentMethod: 'INSTALLMENT', installmentMonths: 12 });
    expect(bank.last().request).toMatchObject({ payment_method: ['bog_loan'], config: { loan: { type: 'ZERO', month: 12 } } });
  });

  it('lets guests order and open their order only with its link', async () => {
    const res = await api().post('/api/orders').send(validCheckout([{ productId: lamp.id, quantity: 1 }]));
    expect(res.status).toBe(201);
    expect((await stored(res.body.id)).userId).toBeNull();
    expect((await api().get(`/api/orders/${res.body.id}`)).status).toBe(401);
    expect((await api().get(`/api/orders/${res.body.id}?token=wrong`)).status).toBe(404);
    expect((await api().get(`/api/orders/${res.body.id}?token=a&token=b`)).status).toBe(404);
    expect((await buyer.get(`/api/orders/${res.body.id}`)).status).toBe(404);
    const opened = await api().get(`/api/orders/${res.body.id}?token=${res.body.accessToken}`);
    expect(opened.status).toBe(200);
    expect(opened.body.accessToken).toBeUndefined();
    expect((await api().get('/api/orders')).status).toBe(401);
    expect(testOutbox.find((e) => e.to === 'jane@example.com')!.text).toContain(`/order/success/${res.body.id}?token=${res.body.accessToken}`);

    await createAdmin({ email: 'admin@example.com' });
    const admin = await loginAs('admin@example.com');
    expect((await admin.get('/api/admin/orders')).body.items[0]).toMatchObject({ id: res.body.id });
  });

  it('lets an administrator refund card orders and never advance unpaid ones', async () => {
    await createAdmin({ email: 'admin@example.com' });
    const admin = await loginAs('admin@example.com');
    const { body } = await buyer.post('/api/orders').send(checkout());
    const early = await admin.patch(`/api/admin/orders/${body.id}/status`).send({ status: 'SHIPPED' });
    expect(early.body.code).toBe('NOT_PAID');
    expect((await admin.post(`/api/admin/orders/${body.id}/refund`)).status).toBe(400);
    expect((await admin.get('/api/admin/stats?range=7')).body.revenue).toBe(0);

    bank.last().status = 'completed';
    await notify();
    expect((await admin.get('/api/admin/stats?range=7')).body.revenue).toBe(body.total);
    expect((await buyer.post(`/api/admin/orders/${body.id}/refund`)).status).toBe(403);
    const refund = await admin.post(`/api/admin/orders/${body.id}/refund`);
    expect(refund.status).toBe(200);
    expect(refund.body.paymentStatus).toBe('REFUNDED');
    expect(bank.refunds).toEqual([bank.last().id]);
    expect((await admin.post(`/api/admin/orders/${body.id}/refund`)).status).toBe(400);
    expect((await admin.get('/api/admin/stats?range=7')).body.revenue).toBe(0);
  });

  it('marks cash orders as paid on delivery and tells the customer in their language', async () => {
    await createAdmin({ email: 'admin@example.com' });
    const admin = await loginAs('admin@example.com');
    const { body } = await buyer.post('/api/orders').set('Accept-Language', 'en').send(checkout({ paymentMethod: 'COD' }));
    expect(testOutbox.find((e) => e.to === 'jane@example.com')!.subject).toBe(`Order ${body.orderNumber} received`);
    const done = await admin.patch(`/api/admin/orders/${body.id}/status`).send({ status: 'DELIVERED' });
    expect(done.body).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
    expect(testOutbox.at(-1)!.subject).toBe(`Order ${body.orderNumber} delivered`);
  });
});
