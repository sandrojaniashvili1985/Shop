import type { Prisma } from '@prisma/client';
import { discountPercent, type HomeData, type Testimonial } from '@shop/shared';
import { localized } from '../../lib/lang';
import { productSummaryInclude, reviewInclude, toMoney, toProductSummary, toReview } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';
import { listBrands } from '../brands/brands.service';
import { getCategoryTree } from '../categories/categories.service';

const TAKE = 8;
const active = { isActive: true };

async function deals() {
  const candidates = await prisma.product.findMany({
    where: { ...active, compareAtPrice: { not: null, gt: prisma.product.fields.price } },
    select: { id: true, price: true, compareAtPrice: true },
  });
  const ids = candidates
    .map((c) => ({ id: c.id, pct: discountPercent(toMoney(c.price), c.compareAtPrice ? toMoney(c.compareAtPrice) : null) }))
    .sort((a, b) => b.pct - a.pct || a.id.localeCompare(b.id))
    .slice(0, TAKE)
    .map((c) => c.id);
  const records = await prisma.product.findMany({ where: { id: { in: ids } }, include: productSummaryInclude });
  const byId = new Map(records.map((r) => [r.id, r]));
  return ids.flatMap((id) => (byId.has(id) ? [toProductSummary(byId.get(id)!)] : []));
}

async function recommended() {
  const featured = await prisma.product.findMany({
    where: { ...active, isFeatured: true },
    include: productSummaryInclude,
    orderBy: [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }, { id: 'asc' }],
    take: TAKE,
  });
  if (featured.length < TAKE) {
    const more = await prisma.product.findMany({
      where: { ...active, id: { notIn: featured.map((f) => f.id) } },
      include: productSummaryInclude,
      orderBy: [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }, { id: 'asc' }],
      take: TAKE - featured.length,
    });
    featured.push(...more);
  }
  return featured.map(toProductSummary);
}

async function testimonials(): Promise<Testimonial[]> {
  const reviews = await prisma.review.findMany({
    where: { rating: 5, isApproved: true, product: active },
    include: {
      ...reviewInclude,
      product: {
        select: { slug: true, name: true, nameKa: true, images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 } },
      },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: 6,
  });
  return reviews.map((r) => ({
    ...toReview(r),
    product: { slug: r.product.slug, name: localized(r.product.name, r.product.nameKa), image: r.product.images[0]?.url ?? '' },
  }));
}

export async function getHomeData(): Promise<HomeData> {
  const list = (orderBy: Prisma.ProductOrderByWithRelationInput) =>
    prisma.product
      .findMany({ where: active, include: productSummaryInclude, orderBy: [orderBy, { id: 'asc' }], take: TAKE })
      .then((rows) => rows.map(toProductSummary));

  const [featuredCategories, trending, bestSellers, newArrivals, dealList, recommendedList, brands, testimonialList] =
    await Promise.all([
      getCategoryTree(),
      list({ viewCount: 'desc' }),
      list({ soldCount: 'desc' }),
      list({ createdAt: 'desc' }),
      deals(),
      recommended(),
      listBrands(),
      testimonials(),
    ]);

  return {
    featuredCategories,
    trending,
    bestSellers,
    newArrivals,
    deals: dealList,
    recommended: recommendedList,
    brands,
    testimonials: testimonialList,
  };
}
