import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createProduct, createUser, seedCatalog } from './helpers/factories';
import { api, getApp, loginAs } from './helpers/app';

type Fixture = Awaited<ReturnType<typeof setup>>;

async function setup() {
  const { categories, acme, globex } = await seedCatalog();
  const phone = await createProduct({
    name: 'Smart Phone X',
    categoryId: categories.smartphones.id,
    brandId: acme.id,
    price: 100,
    compareAtPrice: 150,
    stock: 5,
    ratingAvg: 4.5,
    reviewCount: 10,
    soldCount: 50,
  });
  const laptop = await createProduct({
    name: 'Laptop Pro',
    categoryId: categories.laptops.id,
    brandId: acme.id,
    price: 300,
    stock: 0,
    ratingAvg: 3.2,
    reviewCount: 4,
    soldCount: 10,
  });
  const basicPhone = await createProduct({
    name: 'Basic Phone',
    categoryId: categories.phones.id,
    brandId: globex.id,
    price: 200,
    stock: 3,
    ratingAvg: 4,
    reviewCount: 2,
    soldCount: 30,
  });
  const shirt = await createProduct({
    name: 'Cotton Shirt',
    categoryId: categories.fashion.id,
    brandId: globex.id,
    price: 20,
    stock: 10,
    ratingAvg: 5,
    reviewCount: 1,
    soldCount: 5,
  });
  const hidden = await createProduct({
    name: 'Hidden Phone',
    categoryId: categories.smartphones.id,
    brandId: acme.id,
    isActive: false,
  });
  return { categories, acme, globex, phone, laptop, basicPhone, shirt, hidden };
}

const names = (items: { name: string }[]) => items.map((i) => i.name);

describe('catalog', () => {
  let f: Fixture;
  beforeEach(async () => {
    await resetDb();
    f = await setup();
  });

  it('lists the category tree with descendant product counts', async () => {
    const res = await api().get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.map((c: { slug: string }) => c.slug)).toEqual(['electronics', 'fashion']);
    const electronics = res.body[0];
    expect(electronics.productCount).toBe(3);
    expect(electronics.children.map((c: { slug: string }) => c.slug)).toEqual(['phones', 'laptops']);
    expect(electronics.children[0].children[0]).toMatchObject({ slug: 'smartphones', productCount: 1 });

    const single = await api().get('/api/categories/smartphones');
    expect(single.body.breadcrumbs).toEqual([
      { name: 'Electronics', slug: 'electronics' },
      { name: 'Phones', slug: 'phones' },
      { name: 'Smartphones', slug: 'smartphones' },
    ]);
    expect((await api().get('/api/categories/nope')).status).toBe(404);

    const brands = await api().get('/api/brands');
    expect(brands.body).toEqual([
      expect.objectContaining({ slug: 'acme', productCount: 2 }),
      expect.objectContaining({ slug: 'globex', productCount: 2 }),
    ]);
  });

  it('category filter includes all descendants and only active products', async () => {
    const res = await api().get('/api/products?category=electronics&sort=price_asc');
    expect(res.status).toBe(200);
    expect(names(res.body.items)).toEqual(['Smart Phone X', 'Basic Phone', 'Laptop Pro']);
    expect(res.body.total).toBe(3);
    expect(res.body.category).toMatchObject({ slug: 'electronics', breadcrumbs: [{ name: 'Electronics', slug: 'electronics' }] });
    expect(res.body.category.children).toHaveLength(2);

    const phones = await api().get('/api/products?category=phones');
    expect(names(phones.body.items).sort()).toEqual(['Basic Phone', 'Smart Phone X']);

    const all = await api().get('/api/products');
    expect(all.body.category).toBeNull();
    expect(all.body.total).toBe(4);
  });

  it('combines brand, price, rating and inStock filters', async () => {
    const res = await api().get(
      '/api/products?category=electronics&brands=acme,globex&minPrice=50&maxPrice=250&rating=4&inStock=true',
    );
    expect(names(res.body.items).sort()).toEqual(['Basic Phone', 'Smart Phone X']);

    const acmeOnly = await api().get('/api/products?brands=acme&inStock=true');
    expect(names(acmeOnly.body.items)).toEqual(['Smart Phone X']);

    const onSale = await api().get('/api/products?onSale=true');
    expect(names(onSale.body.items)).toEqual(['Smart Phone X']);
    expect(onSale.body.items[0]).toMatchObject({ discountPercent: 33, compareAtPrice: 150, price: 100, hasVariants: false });

    const search = await api().get('/api/products?q=globex');
    expect(names(search.body.items).sort()).toEqual(['Basic Phone', 'Cotton Shirt']);
  });

  it('sorts with tie-breakers and paginates', async () => {
    const rating = await api().get('/api/products?sort=rating');
    expect(names(rating.body.items)).toEqual(['Cotton Shirt', 'Smart Phone X', 'Basic Phone', 'Laptop Pro']);
    const popular = await api().get('/api/products');
    expect(names(popular.body.items)).toEqual(['Smart Phone X', 'Basic Phone', 'Laptop Pro', 'Cotton Shirt']);
    const priceDesc = await api().get('/api/products?sort=price_desc');
    expect(names(priceDesc.body.items)).toEqual(['Laptop Pro', 'Basic Phone', 'Smart Phone X', 'Cotton Shirt']);

    const page2 = await api().get('/api/products?sort=price_asc&limit=3&page=2');
    expect(page2.body).toMatchObject({ total: 4, page: 2, limit: 3, pages: 2 });
    expect(names(page2.body.items)).toEqual(['Laptop Pro']);

    const bad = await api().get('/api/products?sort=bogus');
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
  });

  it('computes facets ignoring their own filter', async () => {
    const res = await api().get('/api/products?category=electronics&brands=acme&minPrice=150&inStock=true');
    expect(names(res.body.items)).toEqual([]);
    const { facets } = res.body;
    // brand facet ignores `brands` (but applies price + stock): Basic Phone (Globex, 200, in stock)
    expect(facets.brands).toEqual([{ id: f.globex.id, name: 'Globex', slug: 'globex', count: 1 }]);
    // price range ignores min/max price: Acme + in stock in electronics => Smart Phone X only
    expect(facets.priceRange).toEqual({ min: 100, max: 100 });
    // inStock count ignores inStock filter: Acme electronics >= 150 → Laptop Pro (out of stock)
    expect(facets.inStockCount).toBe(0);

    const wide = await api().get('/api/products?category=electronics');
    expect(wide.body.facets.brands).toEqual([
      { id: f.acme.id, name: 'Acme', slug: 'acme', count: 2 },
      { id: f.globex.id, name: 'Globex', slug: 'globex', count: 1 },
    ]);
    expect(wide.body.facets.priceRange).toEqual({ min: 100, max: 300 });
    expect(wide.body.facets.ratingCounts).toEqual({ 1: 3, 2: 3, 3: 3, 4: 2 });
    expect(wide.body.facets.inStockCount).toBe(2);
    expect(wide.body.facets.onSaleCount).toBe(1);

    const rated = await api().get('/api/products?category=electronics&rating=4');
    expect(rated.body.total).toBe(2);
    expect(rated.body.facets.ratingCounts[1]).toBe(3);
  });

  it('suggests products, categories and brands', async () => {
    const short = await api().get('/api/products/suggest?q=s');
    expect(short.body).toEqual({ products: [], categories: [], brands: [] });

    const res = await api().get('/api/products/suggest?q=phone');
    expect(res.body.products.map((p: { name: string }) => p.name)).toEqual(['Smart Phone X', 'Basic Phone']);
    expect(res.body.products[0]).toMatchObject({ brand: 'Acme', price: 100, image: expect.stringContaining('/uploads/') });
    expect(res.body.categories.map((c: { slug: string }) => c.slug).sort()).toEqual(['phones', 'smartphones']);
    const smart = res.body.categories.find((c: { slug: string }) => c.slug === 'smartphones');
    expect(smart.parentName).toBe('Phones');

    const brand = await api().get('/api/products/suggest?q=glob');
    expect(brand.body.brands).toEqual([{ id: f.globex.id, slug: 'globex', name: 'Globex' }]);
  });

  it('returns products by ids in requested order, skipping inactive', async () => {
    const res = await api().get(`/api/products/by-ids?ids=${f.shirt.id},${f.hidden.id},${f.phone.id}`);
    expect(res.body.map((p: { id: string }) => p.id)).toEqual([f.shirt.id, f.phone.id]);
  });

  it('returns product detail, increments views and 404s for inactive products', async () => {
    const res = await api().get(`/api/products/${f.phone.slug}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: f.phone.id,
      isActive: true,
      specs: [{ key: 'Material', value: 'Aluminium' }],
      ratingBreakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      hoverImage: expect.stringContaining('-2.jpg'),
    });
    expect(res.body.images).toHaveLength(2);
    expect(res.body.breadcrumbs.map((b: { slug: string }) => b.slug)).toEqual(['electronics', 'phones', 'smartphones']);
    expect((await prisma.product.findUnique({ where: { id: f.phone.id } }))!.viewCount).toBe(1);

    expect((await api().get(`/api/products/${f.hidden.slug}`)).status).toBe(404);
    expect((await api().get('/api/products/does-not-exist')).status).toBe(404);
  });

  it('returns related products from the same category first', async () => {
    const res = await api().get(`/api/products/${f.phone.slug}/related`);
    expect(names(res.body)).toEqual(['Basic Phone']);
    const home = await api().get('/api/home');
    expect(home.status).toBe(200);
    expect(Object.keys(home.body).sort()).toEqual(
      ['brands', 'bestSellers', 'deals', 'featuredCategories', 'newArrivals', 'recommended', 'testimonials', 'trending'].sort(),
    );
    expect(names(home.body.deals)).toEqual(['Smart Phone X']);
    expect(home.body.bestSellers[0].name).toBe('Smart Phone X');
  });
});

describe('reviews', () => {
  let f: Fixture;
  beforeEach(async () => {
    await resetDb();
    f = await setup();
  });

  it('creates a review, rejects duplicates and recalculates the rating', async () => {
    const author = await createUser({ email: 'reviewer@example.com', firstName: 'Rita' });
    const agent = await loginAs(author.email);
    const review = { rating: 4, title: 'Pretty good', comment: 'Works well and looks great.' };

    expect((await api().post(`/api/products/${f.shirt.slug}/reviews`).send(review)).status).toBe(401);

    const res = await agent.post(`/api/products/${f.shirt.slug}/reviews`).send(review);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ rating: 4, isVerifiedPurchase: false, helpfulCount: 0, author: { firstName: 'Rita', lastInitial: 'U' } });

    const dup = await agent.post(`/api/products/${f.shirt.slug}/reviews`).send(review);
    expect(dup.status).toBe(409);

    const other = await createUser({ email: 'second@example.com' });
    const agent2 = await loginAs(other.email);
    await agent2.post(`/api/products/${f.shirt.slug}/reviews`).send({ ...review, rating: 1 });

    const product = await prisma.product.findUnique({ where: { id: f.shirt.id } });
    expect(product).toMatchObject({ ratingAvg: 2.5, reviewCount: 2 });

    const list = await api().get(`/api/products/${f.shirt.slug}/reviews?sort=highest`);
    expect(list.body).toMatchObject({ total: 2, page: 1, pages: 1 });
    expect(list.body.items.map((r: { rating: number }) => r.rating)).toEqual([4, 1]);

    const helpful = await agent2.post(`/api/reviews/${res.body.id}/helpful`);
    expect(helpful.body).toEqual({ helpfulCount: 1 });
    const again = await agent2.post(`/api/reviews/${res.body.id}/helpful`);
    expect(again.body).toEqual({ helpfulCount: 1 });

    const detail = await api().get(`/api/products/${f.shirt.slug}`);
    expect(detail.body.ratingBreakdown).toEqual({ 1: 1, 2: 0, 3: 0, 4: 1, 5: 0 });
  });

  it('marks verified purchases', async () => {
    const buyer = await createUser({ email: 'buyer@example.com' });
    await prisma.order.create({
      data: {
        orderNumber: 'SH-240101-TEST',
        userId: buyer.id,
        status: 'DELIVERED',
        email: buyer.email,
        subtotal: 20,
        shipping: 5.99,
        tax: 1.6,
        total: 27.59,
        deliveryMethod: 'standard',
        paymentLast4: '4242',
        paymentBrand: 'Visa',
        shippingAddress: {},
        items: {
          create: [{ productId: f.shirt.id, productSlug: f.shirt.slug, name: f.shirt.name, image: '', unitPrice: 20, quantity: 1 }],
        },
      },
    });
    const agent = request.agent(getApp());
    await agent.post('/api/auth/login').send({ email: buyer.email, password: 'Password123' });
    const res = await agent
      .post(`/api/products/${f.shirt.slug}/reviews`)
      .send({ rating: 5, title: 'Love it', comment: 'Fits perfectly, great fabric.' });
    expect(res.body.isVerifiedPurchase).toBe(true);
  });
});
