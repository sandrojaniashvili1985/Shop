import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_CART_QUANTITY } from '@shop/shared';
import { resetDb } from './helpers/db';
import { createCoupon, createProduct, createUser, seedCatalog } from './helpers/factories';
import { api, loginAs } from './helpers/app';

async function setup() {
  const { categories, acme } = await seedCatalog();
  const mug = await createProduct({ name: 'Mug', categoryId: categories.fashion.id, brandId: acme.id, price: 12, stock: 3 });
  const lamp = await createProduct({ name: 'Lamp', categoryId: categories.fashion.id, brandId: acme.id, price: 40, stock: 50 });
  const soldOut = await createProduct({ name: 'Sold Out', categoryId: categories.fashion.id, brandId: acme.id, stock: 0 });
  const tee = await createProduct({
    name: 'Tee',
    categoryId: categories.fashion.id,
    brandId: acme.id,
    price: 25,
    variants: [
      { color: 'Black', size: 'M', stock: 2 },
      { color: 'White', size: 'L', stock: 0 },
    ],
  });
  const hidden = await createProduct({ name: 'Hidden', categoryId: categories.fashion.id, brandId: acme.id, isActive: false });
  const user = await createUser({ email: 'shopper@example.com' });
  return { mug, lamp, soldOut, tee, hidden, user };
}

describe('cart', () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    await resetDb();
    f = await setup();
  });

  it('requires authentication', async () => {
    expect((await api().get('/api/cart')).status).toBe(401);
  });

  it('adds items, sums quantities and clamps to stock', async () => {
    const agent = await loginAs(f.user.email);
    let res = await agent.post('/api/cart/items').send({ productId: f.mug.id, quantity: 2 });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ productId: f.mug.id, variantId: null, quantity: 2, variant: null });
    expect(res.body[0].product).toMatchObject({ id: f.mug.id, price: 12, stock: 3 });

    res = await agent.post('/api/cart/items').send({ productId: f.mug.id, quantity: 2 });
    expect(res.body[0].quantity).toBe(3);

    res = await agent.post('/api/cart/items').send({ productId: f.lamp.id, quantity: MAX_CART_QUANTITY });
    res = await agent.post('/api/cart/items').send({ productId: f.lamp.id, quantity: 5 });
    expect(res.body.map((l: { quantity: number }) => l.quantity)).toEqual([3, MAX_CART_QUANTITY]);

    const lampLine = res.body[1];
    res = await agent.patch(`/api/cart/items/${lampLine.id}`).send({ quantity: 4 });
    expect(res.body[1].quantity).toBe(4);

    res = await agent.delete(`/api/cart/items/${lampLine.id}`);
    expect(res.body).toHaveLength(1);

    expect((await agent.delete('/api/cart')).status).toBe(204);
    expect((await agent.get('/api/cart')).body).toEqual([]);
  });

  it('rejects out-of-stock products and requires a variant for variant products', async () => {
    const agent = await loginAs(f.user.email);
    expect((await agent.post('/api/cart/items').send({ productId: f.soldOut.id, quantity: 1 })).status).toBe(409);
    expect((await agent.post('/api/cart/items').send({ productId: f.hidden.id, quantity: 1 })).status).toBe(404);

    const noVariant = await agent.post('/api/cart/items').send({ productId: f.tee.id, quantity: 1 });
    expect(noVariant.status).toBe(400);

    const [black, white] = f.tee.variants;
    expect((await agent.post('/api/cart/items').send({ productId: f.tee.id, variantId: white.id, quantity: 1 })).status).toBe(409);

    const ok = await agent.post('/api/cart/items').send({ productId: f.tee.id, variantId: black.id, quantity: 5 });
    expect(ok.status).toBe(200);
    expect(ok.body[0]).toMatchObject({ variantId: black.id, quantity: 2, variant: { id: black.id, color: 'Black', size: 'M' } });
    expect(ok.body[0].product.hasVariants).toBe(true);
  });

  it('merges a guest cart by summing and clamping quantities', async () => {
    const agent = await loginAs(f.user.email);
    await agent.post('/api/cart/items').send({ productId: f.mug.id, quantity: 2 });
    const res = await agent.post('/api/cart/merge').send({
      items: [
        { productId: f.mug.id, quantity: 2 },
        { productId: f.lamp.id, quantity: 1 },
        { productId: f.lamp.id, quantity: 2 },
        { productId: f.soldOut.id, quantity: 1 },
        { productId: f.hidden.id, quantity: 1 },
        { productId: f.tee.id, quantity: 1 },
        { productId: 'missing', quantity: 1 },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.map((l: { productId: string; quantity: number }) => [l.productId, l.quantity])).toEqual([
      [f.mug.id, 3],
      [f.lamp.id, 3],
    ]);
  });

  it('previews a guest cart without auth', async () => {
    const [black] = f.tee.variants;
    const res = await api()
      .post('/api/cart/preview')
      .send({
        items: [
          { productId: f.tee.id, variantId: black.id, quantity: 1 },
          { productId: f.hidden.id, quantity: 1 },
          { productId: 'missing', quantity: 1 },
          { productId: f.lamp.id, quantity: 2 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.map((l: { id: string }) => l.id)).toEqual([`${f.tee.id}:${black.id}`, `${f.lamp.id}:`]);
    expect(res.body[1]).toMatchObject({ quantity: 2, variantId: null, product: { name: 'Lamp' } });
  });
});

describe('wishlist', () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    await resetDb();
    f = await setup();
  });

  it('adds, removes and merges products', async () => {
    const agent = await loginAs(f.user.email);
    let res = await agent.post('/api/wishlist').send({ productId: f.mug.id });
    expect(res.body).toEqual({ productIds: [f.mug.id] });
    res = await agent.post('/api/wishlist').send({ productId: f.mug.id });
    expect(res.body).toEqual({ productIds: [f.mug.id] });
    expect((await agent.post('/api/wishlist').send({ productId: 'nope' })).status).toBe(404);

    res = await agent.post('/api/wishlist/merge').send({ productIds: [f.lamp.id, f.mug.id, f.hidden.id, 'missing'] });
    expect(res.status).toBe(200);
    expect(res.body.map((p: { id: string }) => p.id).sort()).toEqual([f.lamp.id, f.mug.id].sort());

    res = await agent.delete(`/api/wishlist/${f.mug.id}`);
    expect(res.body).toEqual({ productIds: [f.lamp.id] });

    const list = await agent.get('/api/wishlist');
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ id: f.lamp.id, name: 'Lamp' });
  });
});

describe('coupons', () => {
  beforeEach(resetDb);

  it('validates codes and minimum subtotal', async () => {
    await createCoupon({ code: 'SAVE10', type: 'PERCENT', value: 10, minSubtotal: 50 });
    await createCoupon({ code: 'FIVE', type: 'FIXED', value: 5 });
    await createCoupon({ code: 'OLD', expiresAt: new Date(Date.now() - 1000) });
    await createCoupon({ code: 'OFF', isActive: false });

    const ok = await api().post('/api/coupons/validate').send({ code: 'save10', subtotal: 80 });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ code: 'SAVE10', type: 'PERCENT', value: 10, discount: 8 });
    expect(ok.body.description).toEqual(expect.any(String));

    const tooLow = await api().post('/api/coupons/validate').send({ code: 'SAVE10', subtotal: 20 });
    expect(tooLow.status).toBe(400);
    expect(tooLow.body.message).toContain('50.00 ₾');

    expect((await api().post('/api/coupons/validate').send({ code: 'FIVE', subtotal: 3 })).body.discount).toBe(3);
    expect((await api().post('/api/coupons/validate').send({ code: 'OLD', subtotal: 100 })).status).toBe(404);
    expect((await api().post('/api/coupons/validate').send({ code: 'OFF', subtotal: 100 })).status).toBe(404);
    expect((await api().post('/api/coupons/validate').send({ code: 'NOPE', subtotal: 100 })).status).toBe(404);
  });
});
