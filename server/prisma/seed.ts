/* Development seed: WIPES EVERY TABLE, then loads the catalog from ./seed-data
   plus demo users, reviews, coupons, orders, carts and wishlists. Run: npm run db:seed */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient, Prisma, type OrderStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { computeCouponDiscount, computeOrderTotals, DELIVERY_METHODS, type DeliveryMethodId } from '@shop/shared';

const prisma = new PrismaClient();
const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seed-data');

/* ------------------------------- seed data types ------------------------------- */
interface SeedCategory {
  name: string;
  nameKa: string;
  slug: string;
  description: string;
  image: string;
  children?: SeedCategory[];
}
interface SeedBrand {
  name: string;
  slug: string;
  code: string;
  logo: string;
}
interface SeedVariant {
  color: string | null;
  colorHex: string | null;
  size: string | null;
  stock: number;
}
interface SeedProduct {
  name: string;
  slug: string;
  brand: string;
  category: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  specs: { key: string; value: string }[];
  isFeatured: boolean;
  daysAgo: number;
  soldCount: number;
  viewCount: number;
  variants?: SeedVariant[];
}

const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')) as T;

/* ------------------------------ deterministic RNG ------------------------------ */
let rngState = 0x5eed2026;
const rand = () => {
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const sample = <T>(arr: readonly T[], n: number): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
};

const NOW = new Date();
const DAY = 86_400_000;
const daysAgo = (d: number, jitterHours = true) =>
  new Date(NOW.getTime() - d * DAY - (jitterHours ? Math.floor(rand() * 20 * 3_600_000) : 0));
const between = (from: Date, to: Date) => new Date(from.getTime() + rand() * Math.max(0, to.getTime() - from.getTime()));

/* --------------------------------- people data --------------------------------- */
const CUSTOMER_NAMES: [string, string][] = [
  ['Olivia', 'Bennett'], ['Liam', 'Nguyen'], ['Emma', 'Rodriguez'], ['Noah', 'Patel'], ['Ava', 'Thompson'],
  ['Ethan', 'Kim'], ['Sophia', 'Martinez'], ['Mason', 'Clarke'], ['Isabella', 'Rossi'], ['Lucas', 'Fischer'],
  ['Mia', 'Okafor'], ['Henry', 'Walsh'], ['Charlotte', 'Dubois'], ['Jack', 'Morrison'], ['Amelia', 'Haddad'],
  ['Leo', 'Sato'], ['Harper', 'Lindqvist'], ['Daniel', 'Cohen'], ['Ella', 'Murphy'], ['Samuel', 'Ortiz'],
  ['Grace', 'Adeyemi'], ['Owen', 'Price'], ['Chloe', 'Novak'], ['Elijah', 'Brooks'], ['Zoe', 'Fernandes'],
  ['Gabriel', 'Hughes'], ['Lily', 'Chen'], ['Nathan', 'Kowalski'], ['Hannah', 'Reyes'], ['Ryan', 'Gallagher'],
];
const CITIES: [string, string, string][] = [
  ['Austin', 'TX', '787'], ['Portland', 'OR', '972'], ['Denver', 'CO', '802'], ['Chicago', 'IL', '606'], ['Seattle', 'WA', '981'],
  ['Brooklyn', 'NY', '112'], ['San Diego', 'CA', '921'], ['Boston', 'MA', '021'], ['Nashville', 'TN', '372'], ['Minneapolis', 'MN', '554'],
  ['Atlanta', 'GA', '303'], ['Philadelphia', 'PA', '191'], ['Phoenix', 'AZ', '850'], ['Raleigh', 'NC', '276'], ['Madison', 'WI', '537'],
];
const STREETS = ['Maple Ave', 'Oak Street', 'Cedar Lane', 'Pine Road', 'Elm Street', 'Willow Way', 'Harbor Blvd', 'Sunset Drive', 'Lakeview Ct', 'Park Place', 'Highland Ave', 'River Road'];
const phone = () => `+1 (${randInt(201, 989)}) ${randInt(200, 989)}-${String(randInt(0, 9999)).padStart(4, '0')}`;
const makeAddress = (fullName: string) => {
  const [city, state, zip] = pick(CITIES);
  return {
    fullName,
    phone: phone(),
    line1: `${randInt(12, 4890)} ${pick(STREETS)}`,
    line2: chance(0.3) ? `Apt ${randInt(1, 40)}${pick(['A', 'B', 'C', ''])}` : null,
    city,
    state,
    postalCode: `${zip}${String(randInt(0, 99)).padStart(2, '0')}`,
    country: 'United States',
  };
};

/* --------------------------------- review copy --------------------------------- */
const ASPECT: Record<string, string[]> = {
  electronics: ['battery life', 'build quality', 'performance', 'screen', 'sound'],
  fashion: ['fit', 'fabric', 'stitching', 'colour', 'comfort'],
  'home-living': ['finish', 'craftsmanship', 'size', 'quality', 'design'],
  sports: ['durability', 'grip', 'weight', 'build', 'comfort'],
  beauty: ['texture', 'scent', 'packaging', 'results', 'longevity'],
};
const TITLES: Record<number, string[]> = {
  5: ['Absolutely love it', 'Exceeded my expectations', 'Worth every penny', 'Best purchase this year', 'Five stars, no question', 'Perfect in every way', 'Buying another one', 'Exactly what I wanted'],
  4: ['Really good, minor nitpicks', 'Great value', 'Very happy overall', 'Solid choice', 'Would recommend', 'Almost perfect'],
  3: ['Decent but not amazing', 'Does the job', 'Mixed feelings', 'Okay for the price', 'Good, not great'],
  2: ['Not what I expected', 'Disappointed', 'Quality could be better', 'Wouldn’t buy again'],
  1: ['Returned it', 'Very disappointing', 'Did not work for me', 'Poor quality'],
};
const COMMENTS: Record<number, string[]> = {
  5: [
    'I have been using the {name} every day for a few weeks now and it still feels like a treat. The {aspect} is outstanding and it arrived beautifully packaged.',
    'Honestly one of the nicest things I own. The {aspect} is far better than I expected at this price, and delivery was quick too.',
    'Did a lot of research before choosing this and I am so glad I did. The {aspect} is superb and it looks even better in person than in the photos.',
    'Bought this as a gift and ended up ordering one for myself. Excellent {aspect}, great attention to detail.',
    'Fantastic quality. The {aspect} stands out immediately and customer service answered my question within an hour.',
    'Love, love, love it. Great {aspect}, feels premium and well thought out. Would happily buy from this brand again.',
  ],
  4: [
    'Really pleased with the {name}. The {aspect} is great — I am only taking off a star because shipping took a couple of days longer than quoted.',
    'Very good overall. The {aspect} is impressive, although I wish it came in a few more colour options.',
    'Great value for money. The {aspect} is solid; it took a little getting used to, but I would recommend it.',
    'Nice product with good {aspect}. Packaging could be more eco-friendly, but that is a minor gripe.',
    'Does everything I needed and the {aspect} is better than my previous one. Not perfect, but close.',
  ],
  3: [
    'It is fine. The {aspect} is okay but not as good as the description suggested. Might keep it, might return it.',
    'Average experience. The {aspect} is decent, but I expected a bit more for the price.',
    'Some things I like, some I don’t. The {aspect} is good but it feels a little less premium than I hoped.',
  ],
  2: [
    'Not impressed. The {aspect} was noticeably worse than expected and the photos are a little flattering.',
    'Had high hopes but the {aspect} let me down. Customer service was helpful at least.',
  ],
  1: [
    'Unfortunately the {aspect} was poor and mine arrived with a defect. Returned for a refund, which was processed quickly.',
    'Did not live up to the hype at all. The {aspect} was a real letdown for me.',
  ],
};
const pickRating = () => {
  const r = rand();
  return r < 0.47 ? 5 : r < 0.78 ? 4 : r < 0.89 ? 3 : r < 0.95 ? 2 : 1;
};

/* ------------------------------------ main ------------------------------------ */
const TABLES = [
  'ReviewVote', 'Review', 'CartItem', 'WishlistItem', 'OrderItem', 'Order', 'Coupon', 'ProductVariant', 'ProductImage',
  'Product', 'Brand', 'Category', 'Address', 'RefreshToken', 'PasswordResetToken', 'User', 'NewsletterSubscriber', 'ContactMessage',
];

async function inBatches<T>(items: T[], size: number, fn: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

/** This script deletes all data, so it only runs on a developer's own database. */
function assertSafeDatabase() {
  if (process.env.SEED_WIPE_DATABASE === 'yes-delete-everything') return;
  let host: string;
  try {
    host = new URL(process.env.DATABASE_URL ?? '').hostname;
  } catch {
    host = '(unknown)';
  }
  if (process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]', 'postgres'].includes(host)) return;
  throw new Error(
    `The seed deletes ALL data, so it refuses to run on "${host}" (NODE_ENV=${process.env.NODE_ENV ?? 'unset'}).\n` +
      'If you really want to erase this database, set SEED_WIPE_DATABASE=yes-delete-everything.',
  );
}

async function main() {
  assertSafeDatabase();
  const t0 = Date.now();
  const categoriesData = readJson<SeedCategory[]>('categories.json');
  const brandsData = readJson<SeedBrand[]>('brands.json');
  const productsData = readJson<SeedProduct[]>('products.json');

  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`);

  /* ---------------- categories ---------------- */
  const categoryIds = new Map<string, string>();
  const topOf = new Map<string, string>();
  for (const [i, top] of categoriesData.entries()) {
    const created = await prisma.category.create({
      data: { name: top.name, nameKa: top.nameKa, slug: top.slug, description: top.description, image: top.image, sortOrder: i },
    });
    categoryIds.set(top.slug, created.id);
    await prisma.category.createMany({
      data: (top.children ?? []).map((ch, j) => ({
        name: ch.name, nameKa: ch.nameKa, slug: ch.slug, description: ch.description, image: ch.image, sortOrder: j, parentId: created.id,
      })),
    });
    for (const ch of top.children ?? []) topOf.set(ch.slug, top.slug);
  }
  for (const c of await prisma.category.findMany({ select: { id: true, slug: true } })) categoryIds.set(c.slug, c.id);

  /* ---------------- brands ---------------- */
  await prisma.brand.createMany({ data: brandsData.map((b) => ({ name: b.name, slug: b.slug, logo: b.logo })) });
  const brandIds = new Map((await prisma.brand.findMany({ select: { id: true, slug: true } })).map((b) => [b.slug, b.id]));
  const brandCode = new Map(brandsData.map((b) => [b.slug, b.code]));

  /* ---------------- products ---------------- */
  const skuPart = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  await inBatches(productsData.map((p, i) => ({ p, i })), 10, ({ p, i }) => {
    const categoryId = categoryIds.get(p.category);
    const brandId = brandIds.get(p.brand);
    if (!categoryId || !brandId) throw new Error(`Unknown category/brand for ${p.slug}`);
    const createdAt = daysAgo(p.daysAgo);
    const code = `${brandCode.get(p.brand)}-${String(i + 1).padStart(3, '0')}`;
    return prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        shortDescription: p.shortDescription,
        description: p.description,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        stock: p.stock,
        specs: p.specs as unknown as Prisma.InputJsonValue,
        soldCount: p.soldCount,
        viewCount: p.viewCount,
        isFeatured: p.isFeatured,
        categoryId,
        brandId,
        createdAt,
        updatedAt: createdAt,
        images: {
          create: ['front view', 'alternate view', 'lifestyle'].map((label, k) => ({
            url: `/images/products/${p.slug}-${k + 1}.svg`,
            alt: `${p.name} — ${label}`,
            sortOrder: k,
          })),
        },
        variants: p.variants?.length
          ? {
              create: p.variants.map((v) => ({
                color: v.color,
                colorHex: v.colorHex,
                size: v.size,
                stock: v.stock,
                sku: [code, v.color && skuPart(v.color), v.size && skuPart(v.size)].filter(Boolean).join('-'),
              })),
            }
          : undefined,
      },
    });
  });
  const products = await prisma.product.findMany({
    include: { variants: true, images: { orderBy: { sortOrder: 'asc' } }, category: { select: { slug: true } } },
  });
  const productBySlug = new Map(products.map((p) => [p.slug, p]));

  /* ---------------- users ---------------- */
  const [adminHash, customerHash, sharedHash] = await Promise.all([
    bcrypt.hash('Admin123!', 10),
    bcrypt.hash('Customer123!', 10),
    bcrypt.hash('Password123!', 10),
  ]);
  const admin = await prisma.user.create({
    data: { email: 'admin@shop.dev', passwordHash: adminHash, firstName: 'Alex', lastName: 'Morgan', role: 'ADMIN', phone: '+1 (415) 555-0142', createdAt: daysAgo(240) },
  });
  const demo = await prisma.user.create({
    data: {
      email: 'customer@shop.dev', passwordHash: customerHash, firstName: 'Jamie', lastName: 'Carter', phone: '+1 (512) 555-0187', createdAt: daysAgo(150),
      addresses: {
        create: [
          { label: 'Home', fullName: 'Jamie Carter', phone: '+1 (512) 555-0187', line1: '2417 Maple Avenue', line2: 'Apt 4B', city: 'Austin', state: 'TX', postalCode: '78704', country: 'United States', isDefault: true },
          { label: 'Work', fullName: 'Jamie Carter', phone: '+1 (512) 555-0110', line1: '500 Congress Avenue', line2: 'Floor 12', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States', isDefault: false },
        ],
      },
    },
  });
  await prisma.user.createMany({
    data: CUSTOMER_NAMES.map(([firstName, lastName], i) => ({
      email: `${firstName}.${lastName}${i % 4 === 0 ? randInt(1, 99) : ''}@example.com`.toLowerCase(),
      passwordHash: sharedHash,
      firstName,
      lastName,
      phone: chance(0.7) ? phone() : null,
      createdAt: daysAgo(randInt(0, 120)),
    })),
  });
  const customers = await prisma.user.findMany({ where: { role: 'USER', id: { not: demo.id } }, orderBy: { createdAt: 'asc' } });
  await prisma.address.createMany({
    data: customers.map((u) => ({ userId: u.id, label: 'Home', isDefault: true, ...makeAddress(`${u.firstName} ${u.lastName}`), createdAt: u.createdAt })),
  });
  const addressByUser = new Map((await prisma.address.findMany({ where: { isDefault: true } })).map((a) => [a.userId, a]));
  const reviewers = customers; // demo account starts with no reviews so it can write its own

  /* ---------------- reviews ---------------- */
  const reviewRows: Prisma.ReviewCreateManyInput[] = [];
  const reviewed = new Set<string>();
  for (const p of products) {
    const top = topOf.get(p.category.slug) ?? 'electronics';
    for (const user of sample(reviewers, randInt(2, 12))) {
      const rating = pickRating();
      const from = p.createdAt > user.createdAt ? p.createdAt : user.createdAt;
      reviewRows.push({
        productId: p.id,
        userId: user.id,
        rating,
        title: pick(TITLES[rating]),
        comment: pick(COMMENTS[rating]).replace('{name}', p.name).replace('{aspect}', pick(ASPECT[top])),
        isVerifiedPurchase: chance(0.6),
        isApproved: true,
        helpfulCount: Math.floor(Math.pow(rand(), 2.5) * 48),
        createdAt: between(from, NOW),
      });
      reviewed.add(`${p.id}:${user.id}`);
    }
  }
  // a handful awaiting moderation
  const pending: [number, string, string][] = [
    [5, 'Arrived yesterday — first impressions', 'Too early for a full verdict, but it looks great out of the box and setup took two minutes.'],
    [2, 'Smaller than I expected', 'Check the dimensions carefully before ordering; it is noticeably smaller than it looks in the photos.'],
    [1, 'Stopped working', 'Worked for a week and then stopped completely. Waiting to hear back from support.'],
    [4, 'Good, but pricey', 'Quality is excellent but I would wait for a sale — there are cheaper alternatives.'],
    [3, 'Colour slightly different', 'The colour is a bit more muted than on my screen. Otherwise it is fine.'],
  ];
  for (const [rating, title, comment] of pending) {
    let p = pick(products), user = pick(reviewers);
    while (reviewed.has(`${p.id}:${user.id}`)) { p = pick(products); user = pick(reviewers); }
    reviewed.add(`${p.id}:${user.id}`);
    reviewRows.push({ productId: p.id, userId: user.id, rating, title, comment, isApproved: false, isVerifiedPurchase: chance(0.5), createdAt: daysAgo(randInt(0, 3)) });
  }
  await prisma.review.createMany({ data: reviewRows });
  const stats = await prisma.review.groupBy({ by: ['productId'], where: { isApproved: true }, _avg: { rating: true }, _count: { _all: true } });
  await prisma.$transaction(
    stats.map((s) =>
      prisma.product.update({
        where: { id: s.productId },
        data: { ratingAvg: Math.round((s._avg.rating ?? 0) * 10) / 10, reviewCount: s._count._all },
      }),
    ),
  );

  /* ---------------- coupons ---------------- */
  await prisma.coupon.createMany({
    data: [
      { code: 'WELCOME10', type: 'PERCENT', value: 10, createdAt: daysAgo(200, false) },
      { code: 'SAVE20', type: 'FIXED', value: 20, minSubtotal: 150, createdAt: daysAgo(120, false) },
      { code: 'SUMMER15', type: 'PERCENT', value: 15, minSubtotal: 50, expiresAt: new Date(NOW.getTime() + 60 * DAY), createdAt: daysAgo(95, false) },
      { code: 'EXPIRED5', type: 'PERCENT', value: 5, expiresAt: new Date(NOW.getTime() - DAY), createdAt: daysAgo(90, false) },
      { code: 'OLDCODE', type: 'PERCENT', value: 25, isActive: false, createdAt: daysAgo(300, false) },
    ],
  });
  const coupons = await prisma.coupon.findMany({ where: { code: { in: ['WELCOME10', 'SAVE20', 'SUMMER15'] } } });

  /* ---------------- orders ---------------- */
  const orderNumbers = new Set<string>();
  const ALNUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const makeOrderNumber = (d: Date) => {
    const ymd = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
    let n: string;
    do n = `SH-${ymd}-${Array.from({ length: 4 }, () => pick([...ALNUM])).join('')}`;
    while (orderNumbers.has(n));
    orderNumbers.add(n);
    return n;
  };
  const statusFor = (age: number): OrderStatus => {
    const r = rand();
    if (age > 14) return r < 0.88 ? 'DELIVERED' : 'CANCELLED';
    if (age > 7) return r < 0.4 ? 'SHIPPED' : r < 0.9 ? 'DELIVERED' : 'CANCELLED';
    if (age >= 2) return r < 0.4 ? 'PROCESSING' : r < 0.9 ? 'SHIPPED' : 'CANCELLED';
    return r < 0.6 ? 'PENDING' : 'PROCESSING';
  };
  const deliveryIds = DELIVERY_METHODS.map((m) => m.id);
  const pickDelivery = (): DeliveryMethodId => {
    const r = rand();
    return r < 0.65 ? deliveryIds[0] : r < 0.9 ? deliveryIds[1] : deliveryIds[2];
  };
  const CARD_BRANDS = ['Visa', 'Visa', 'Mastercard', 'Mastercard', 'Amex', 'Discover'];

  type OrderPlan = { user: (typeof customers)[number]; age: number; status?: OrderStatus };
  const plans: OrderPlan[] = [
    { user: demo, age: 1, status: 'PROCESSING' },
    { user: demo, age: 9, status: 'SHIPPED' },
    { user: demo, age: 32, status: 'DELIVERED' },
    { user: demo, age: 71, status: 'DELIVERED' },
  ];
  while (plans.length < 80) {
    const age = Math.floor(90 * Math.pow(rand(), 1.6));
    const eligible = customers.filter((u) => u.createdAt.getTime() <= NOW.getTime() - age * DAY);
    plans.push({ user: pick(eligible.length ? eligible : customers), age });
  }
  const demoAddress = await prisma.address.findFirstOrThrow({ where: { userId: demo.id, isDefault: true } });
  addressByUser.set(demo.id, demoAddress);

  await inBatches(plans, 10, async ({ user, age, status }) => {
    const createdAt = daysAgo(age);
    const lines = sample(products, randInt(1, 4)).map((p) => {
      const variant = p.variants.length ? pick(p.variants) : null;
      return {
        productId: p.id,
        variantId: variant?.id ?? null,
        productSlug: p.slug,
        name: p.name,
        image: p.images[0]?.url ?? `/images/products/${p.slug}-1.svg`,
        variantLabel: variant ? [variant.color, variant.size].filter(Boolean).join(' / ') : null,
        unitPrice: Number(p.price),
        quantity: chance(0.8) ? 1 : randInt(2, 3),
      };
    });
    const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    const coupon = chance(0.22) ? pick(coupons) : null;
    const discount = coupon
      ? computeCouponDiscount({ type: coupon.type, value: Number(coupon.value), minSubtotal: coupon.minSubtotal ? Number(coupon.minSubtotal) : null }, subtotal)
      : 0;
    const appliedCoupon = coupon && discount > 0 ? coupon : null;
    const deliveryMethod = pickDelivery();
    const totals = computeOrderTotals({ subtotal, discount: appliedCoupon ? discount : 0, deliveryMethod });
    const addr = addressByUser.get(user.id);
    const finalStatus = status ?? statusFor(age);
    return prisma.order.create({
      data: {
        orderNumber: makeOrderNumber(createdAt),
        userId: user.id,
        status: finalStatus,
        email: user.email,
        ...totals,
        couponId: appliedCoupon?.id ?? null,
        couponCode: appliedCoupon?.code ?? null,
        deliveryMethod,
        paymentMethod: 'CARD',
        paymentStatus: finalStatus === 'CANCELLED' ? 'REFUNDED' : 'PAID',
        paidAt: createdAt,
        paymentLast4: String(randInt(0, 9999)).padStart(4, '0').replace(/^0002$/, '4242'),
        paymentBrand: pick(CARD_BRANDS),
        notes: chance(0.12) ? pick(['Please leave the parcel with the concierge.', 'Gift — please don’t include the receipt.', 'Ring the bell twice, thanks!']) : null,
        shippingAddress: {
          fullName: addr?.fullName ?? `${user.firstName} ${user.lastName}`,
          phone: addr?.phone ?? phone(),
          line1: addr?.line1 ?? '1 Main Street',
          line2: addr?.line2 ?? null,
          city: addr?.city ?? 'Austin',
          state: addr?.state ?? 'TX',
          postalCode: addr?.postalCode ?? '78701',
          country: addr?.country ?? 'United States',
        },
        createdAt,
        updatedAt: finalStatus === 'PENDING' ? createdAt : new Date(Math.min(NOW.getTime(), createdAt.getTime() + randInt(1, 5) * DAY)),
        items: { create: lines },
      },
    });
  });

  /* ---------------- demo cart & wishlist ---------------- */
  const need = (slug: string) => {
    const p = productBySlug.get(slug);
    if (!p) throw new Error(`Missing product ${slug}`);
    return p;
  };
  const tee = need('essential-organic-tee');
  const teeVariant = tee.variants.find((v) => v.stock > 0 && v.size === 'M') ?? tee.variants.find((v) => v.stock > 0);
  const buds = need('sonique-pulse-buds-pro');
  await prisma.cartItem.createMany({
    data: [
      { userId: demo.id, productId: tee.id, variantId: teeVariant?.id ?? null, quantity: 2 },
      { userId: demo.id, productId: buds.id, quantity: 1 },
    ],
  });
  await prisma.wishlistItem.createMany({
    data: ['nova-x-pro', 'haven-boucle-lounge-chair', 'rose-velours-eau-de-parfum'].map((slug, i) => ({
      userId: demo.id, productId: need(slug).id, createdAt: daysAgo(i * 4 + 2),
    })),
  });
  // a few other customers with wishlists too
  await prisma.wishlistItem.createMany({
    data: customers.slice(0, 8).flatMap((u) => sample(products, randInt(1, 3)).map((p) => ({ userId: u.id, productId: p.id }))),
    skipDuplicates: true,
  });

  /* ---------------- contact & newsletter ---------------- */
  await prisma.contactMessage.createMany({
    data: [
      { name: 'Olivia Bennett', email: 'olivia.bennett@example.com', subject: 'Order arrived damaged', message: 'Hi there, my ceramic vase arrived with a small chip on the rim. Could you advise on a replacement? Photos available on request.', isRead: false, createdAt: daysAgo(1) },
      { name: 'Marcus Lee', email: 'marcus.lee@example.com', subject: 'Wholesale enquiry', message: 'We run a boutique hotel group and are interested in ordering lounge chairs and table lamps in bulk. Who can I talk to about trade pricing?', isRead: false, createdAt: daysAgo(3) },
      { name: 'Priya Shah', email: 'priya.shah@example.com', subject: 'Sizing question', message: 'I usually wear a US 8.5 — would you recommend a US 8 or a US 9 for the Aero Runner?', isRead: true, createdAt: daysAgo(6) },
      { name: 'Tom Becker', email: 'tom.becker@example.com', subject: 'Great service!', message: 'Just wanted to say thanks — my order arrived a day early and the packaging was lovely. Will definitely be back.', isRead: true, createdAt: daysAgo(12) },
    ],
  });
  await prisma.newsletterSubscriber.createMany({
    data: [
      'jamie.carter@example.com', 'olivia.bennett@example.com', 'sam.wright@example.com', 'nina.alvarez@example.com', 'kenji.watanabe@example.com',
      'laura.meyer@example.com', 'dev.kapoor@example.com', 'ines.moreau@example.com', 'ben.foster@example.com', 'alice.zhang@example.com',
      'carlos.mendes@example.com', 'freya.olsen@example.com',
    ].map((email) => ({ email, createdAt: daysAgo(randInt(0, 100)) })),
  });

  /* ---------------- summary ---------------- */
  const [cats, brs, prods, imgs, vars, users, reviews, pendingReviews, orders, items, coupCount] = await Promise.all([
    prisma.category.count(), prisma.brand.count(), prisma.product.count(), prisma.productImage.count(), prisma.productVariant.count(),
    prisma.user.count(), prisma.review.count({ where: { isApproved: true } }), prisma.review.count({ where: { isApproved: false } }),
    prisma.order.count(), prisma.orderItem.count(), prisma.coupon.count(),
  ]);
  console.log(`🌱 Seed complete in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.table({
    categories: cats, brands: brs, products: prods, images: imgs, variants: vars, users,
    reviews: reviews, 'reviews (pending)': pendingReviews, orders, 'order items': items, coupons: coupCount,
  });
  console.log(`Admin:    admin@shop.dev / Admin123!   (${admin.id})`);
  console.log('Customer: customer@shop.dev / Customer123!');
  console.log('Other customers use password: Password123!');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
