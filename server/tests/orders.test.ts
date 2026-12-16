import { beforeEach, describe, expect, it } from 'vitest';
import { computeOrderTotals } from '@shop/shared';
import { prisma, resetDb } from './helpers/db';
import { createCoupon, createProduct, createUser, seedCatalog } from './helpers/factories';
import { loginAs, validCheckout } from './helpers/app';
import { detectCardBrand } from '../src/modules/orders/orders.service';

async function setup() {
  const { categories, acme } = await seedCatalog();
  const lamp = await createProduct({ name: 'Lamp', categoryId: categories.fashion.id, brandId: acme.id, price: 40, stock: 5 });
  const tee = await createProduct({
    name: 'Tee',
    categoryId: categories.fashion.id,
    brandId: acme.id,
    price: 25.5,
    variants: [
      { color: 'Black', size: 'M', stock: 3 },
      { color: 'White', size: 'L', stock: 4 },
    ],
  });
  const user = await createUser({ email: 'buyer@example.com' });
  const other = await createUser({ email: 'other@example.com' });
  return { lamp, tee, user, other };
}

describe('orders', () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    await resetDb();
    f = await setup();
  });

  it('prices on the server, decrements stock and clears purchased cart lines', async () => {
    const agent = await loginAs(f.user.email);
    const [black] = f.tee.variants;
    await agent.post('/api/cart/items').send({ productId: f.lamp.id, quantity: 1 });
    await agent.post('/api/cart/items').send({ productId: f.tee.id, variantId: black.id, quantity: 1 });

    const res = await agent.post('/api/orders').send(
      validCheckout([
        { productId: f.lamp.id, quantity: 2, unitPrice: 0.01, price: 0.01 } as never,
        { productId: f.tee.id, variantId: black.id, quantity: 2 },
      ]),
    );
    expect(res.status).toBe(201);
    const expected = computeOrderTotals({ subtotal: 2 * 40 + 2 * 25.5, deliveryMethod: 'standard' });
    expect(res.body).toMatchObject({
      status: 'PENDING',
      email: 'jane@example.com',
      ...expected,
      couponCode: null,
      deliveryMethod: 'standard',
      paymentLast4: '4242',
      paymentBrand: 'Visa',
      notes: null,
      shippingAddress: { fullName: 'Jane Doe', line2: null, city: 'Springfield' },
    });
    expect(res.body.orderNumber).toMatch(/^SH-\d{6}-[A-Z0-9]{4}$/);
    expect(res.body.items).toEqual([
      expect.objectContaining({ productId: f.lamp.id, unitPrice: 40, quantity: 2, lineTotal: 80, variantLabel: null }),
      expect.objectContaining({ productId: f.tee.id, unitPrice: 25.5, quantity: 2, lineTotal: 51, variantLabel: 'Black / M' }),
    ]);
    const created = new Date(res.body.createdAt).getTime();
    expect(new Date(res.body.estimatedDelivery).getTime() - created).toBe(5 * 24 * 60 * 60 * 1000);

    const lamp = await prisma.product.findUniqueOrThrow({ where: { id: f.lamp.id } });
    expect(lamp).toMatchObject({ stock: 3, soldCount: 2 });
    const tee = await prisma.product.findUniqueOrThrow({ where: { id: f.tee.id }, include: { variants: true } });
    expect(tee.variants.find((v) => v.id === black.id)!.stock).toBe(1);
    expect(tee).toMatchObject({ stock: 5, soldCount: 2 });

    expect((await agent.get('/api/cart')).body).toEqual([]);

    const list = await agent.get('/api/orders');
    expect(list.body).toMatchObject({ total: 1, page: 1, pages: 1 });
    expect(list.body.items[0].id).toBe(res.body.id);
  });

  it('applies coupons server-side', async () => {
    await createCoupon({ code: 'TAKE10', type: 'FIXED', value: 10, minSubtotal: 30 });
    const agent = await loginAs(f.user.email);
    const res = await agent.post('/api/orders').send(validCheckout([{ productId: f.lamp.id, quantity: 1 }], { couponCode: 'take10' }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ couponCode: 'TAKE10', ...computeOrderTotals({ subtotal: 40, discount: 10 }) });

    const tooSmall = await agent
      .post('/api/orders')
      .send(validCheckout([{ productId: f.tee.id, variantId: f.tee.variants[0].id, quantity: 1 }], { couponCode: 'TAKE10' }));
    expect(tooSmall.status).toBe(400);
  });

  it('returns 409 naming the product when stock is insufficient', async () => {
    const agent = await loginAs(f.user.email);
    const res = await agent.post('/api/orders').send(validCheckout([{ productId: f.lamp.id, quantity: 6 }]));
    expect(res.status).toBe(409);
    expect(res.body.message).toContain('Lamp');
    const variant = await agent
      .post('/api/orders')
      .send(validCheckout([{ productId: f.tee.id, variantId: f.tee.variants[0].id, quantity: 4 }]));
    expect(variant.status).toBe(409);
    expect(variant.body.message).toContain('Tee');
    const missingVariant = await agent.post('/api/orders').send(validCheckout([{ productId: f.tee.id, quantity: 1 }]));
    expect(missingVariant.status).toBe(400);
    expect(await prisma.order.count()).toBe(0);
  });

  it('declines cards ending in 0002 without touching stock', async () => {
    const agent = await loginAs(f.user.email);
    const res = await agent.post('/api/orders').send(
      validCheckout([{ productId: f.lamp.id, quantity: 1 }], {
        payment: { cardName: 'Jane Doe', cardNumber: '4000000000000002', expiry: '12/39', cvc: '123' },
      }),
    );
    expect(res.status).toBe(402);
    expect(res.body.message).toBe('Your card was declined');
    expect((await prisma.product.findUniqueOrThrow({ where: { id: f.lamp.id } })).stock).toBe(5);
    expect(await prisma.order.count()).toBe(0);
  });

  it('cancels pending orders and restocks; hides orders from other users', async () => {
    const agent = await loginAs(f.user.email);
    const [, white] = f.tee.variants;
    const order = await agent
      .post('/api/orders')
      .send(validCheckout([{ productId: f.tee.id, variantId: white.id, quantity: 3 }, { productId: f.lamp.id, quantity: 1 }]));
    expect(order.status).toBe(201);

    const otherAgent = await loginAs(f.other.email);
    expect((await otherAgent.get(`/api/orders/${order.body.id}`)).status).toBe(404);
    expect((await otherAgent.post(`/api/orders/${order.body.id}/cancel`)).status).toBe(404);
    expect((await agent.get(`/api/orders/${order.body.id}`)).status).toBe(200);

    const cancelled = await agent.post(`/api/orders/${order.body.id}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('CANCELLED');

    const tee = await prisma.product.findUniqueOrThrow({ where: { id: f.tee.id }, include: { variants: true } });
    expect(tee.variants.find((v) => v.id === white.id)!.stock).toBe(4);
    expect(tee).toMatchObject({ stock: 7, soldCount: 0 });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: f.lamp.id } })).toMatchObject({ stock: 5, soldCount: 0 });

    expect((await agent.post(`/api/orders/${order.body.id}/cancel`)).status).toBe(400);
  });

  it('detects card brands', () => {
    expect(detectCardBrand('4242424242424242')).toBe('Visa');
    expect(detectCardBrand('5555555555554444')).toBe('Mastercard');
    expect(detectCardBrand('2223003122003222')).toBe('Mastercard');
    expect(detectCardBrand('378282246310005')).toBe('Amex');
    expect(detectCardBrand('6011111111111117')).toBe('Discover');
    expect(detectCardBrand('6500000000000002')).toBe('Discover');
    expect(detectCardBrand('3530111333300000')).toBe('Card');
  });
});
