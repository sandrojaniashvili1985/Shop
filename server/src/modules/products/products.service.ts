import { Prisma } from '@prisma/client';
import type {
  ProductFacets,
  ProductListResponse,
  ProductQuery,
  ProductSummary,
  SearchSuggestions,
} from '@shop/shared';
import { notFound } from '../../lib/errors';
import { localized } from '../../lib/lang';
import {
  newArrivalCutoff,
  productDetailInclude,
  productSummaryInclude,
  toMoney,
  toProductDetail,
  toProductSummary,
} from '../../lib/mappers';
import { paginate, paginated } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { ancestors, descendantIds, loadCategoryTree, resolveCategory } from '../categories/categories.service';

type FacetKey = 'brands' | 'price' | 'rating' | 'inStock' | 'onSale';

const onSaleWhere = (): Prisma.ProductWhereInput => ({
  compareAtPrice: { not: null, gt: prisma.product.fields.price },
});

function textSearchWhere(q: string): Prisma.ProductWhereInput {
  const contains = { contains: q, mode: 'insensitive' as const };
  return {
    OR: [
      { name: contains },
      { nameKa: contains },
      { shortDescription: contains },
      { shortDescriptionKa: contains },
      { brand: { name: contains } },
      { category: { OR: [{ name: contains }, { nameKa: contains }] } },
    ],
  };
}

function buildWhere(query: ProductQuery, categoryIds: string[] | null, omit: FacetKey[] = []): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [{ isActive: true }];
  if (categoryIds) and.push({ categoryId: { in: categoryIds } });
  if (query.q) and.push(textSearchWhere(query.q));
  if (query.brands?.length && !omit.includes('brands')) and.push({ brand: { slug: { in: query.brands } } });
  if (!omit.includes('price') && (query.minPrice !== undefined || query.maxPrice !== undefined)) {
    and.push({ price: { gte: query.minPrice, lte: query.maxPrice } });
  }
  if (query.rating !== undefined && !omit.includes('rating')) and.push({ ratingAvg: { gte: query.rating } });
  if (query.inStock && !omit.includes('inStock')) and.push({ stock: { gt: 0 } });
  if (query.onSale && !omit.includes('onSale')) and.push(onSaleWhere());
  if (query.isNew) and.push({ createdAt: { gte: newArrivalCutoff() } });
  if (query.featured) and.push({ isFeatured: true });
  return { AND: and };
}

function orderByFor(sort: ProductQuery['sort']): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case 'newest':
      return [{ createdAt: 'desc' }, { id: 'asc' }];
    case 'price_asc':
      return [{ price: 'asc' }, { id: 'asc' }];
    case 'price_desc':
      return [{ price: 'desc' }, { id: 'asc' }];
    case 'rating':
      return [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }, { id: 'asc' }];
    case 'popular':
    default:
      return [{ soldCount: 'desc' }, { id: 'asc' }];
  }
}

async function computeFacets(query: ProductQuery, categoryIds: string[] | null): Promise<ProductFacets> {
  const brandWhere = buildWhere(query, categoryIds, ['brands']);
  const priceWhere = buildWhere(query, categoryIds, ['price']);
  const ratingWhere = buildWhere(query, categoryIds, ['rating']);
  const stockWhere = buildWhere(query, categoryIds, ['inStock']);
  const saleWhere = buildWhere(query, categoryIds, ['onSale']);

  const ratingCount = (n: number) => prisma.product.count({ where: { AND: [ratingWhere, { ratingAvg: { gte: n } }] } });

  const [brandGroups, priceAgg, r1, r2, r3, r4, inStockCount, onSaleCount] = await Promise.all([
    prisma.product.groupBy({ by: ['brandId'], where: brandWhere, _count: { _all: true } }),
    prisma.product.aggregate({ where: priceWhere, _min: { price: true }, _max: { price: true } }),
    ratingCount(1),
    ratingCount(2),
    ratingCount(3),
    ratingCount(4),
    prisma.product.count({ where: { AND: [stockWhere, { stock: { gt: 0 } }] } }),
    prisma.product.count({ where: { AND: [saleWhere, onSaleWhere()] } }),
  ]);

  const brandRecords = await prisma.brand.findMany({
    where: { id: { in: brandGroups.map((g) => g.brandId) } },
    orderBy: { name: 'asc' },
  });
  const counts = new Map(brandGroups.map((g) => [g.brandId, g._count._all]));

  return {
    brands: brandRecords.map((b) => ({ id: b.id, name: b.name, slug: b.slug, count: counts.get(b.id) ?? 0 })),
    priceRange: {
      min: priceAgg._min.price ? toMoney(priceAgg._min.price) : 0,
      max: priceAgg._max.price ? toMoney(priceAgg._max.price) : 0,
    },
    ratingCounts: { 1: r1, 2: r2, 3: r3, 4: r4 },
    inStockCount,
    onSaleCount,
  };
}

export async function listProducts(query: ProductQuery): Promise<ProductListResponse> {
  let categoryIds: string[] | null = null;
  let category: ProductListResponse['category'] = null;
  if (query.category) {
    const tree = await loadCategoryTree();
    category = await resolveCategory(query.category, tree);
    categoryIds = descendantIds(tree, category.id);
  }

  const where = buildWhere(query, categoryIds);
  const [records, total, facets] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productSummaryInclude,
      orderBy: orderByFor(query.sort),
      ...paginate(query.page, query.limit),
    }),
    prisma.product.count({ where }),
    computeFacets(query, categoryIds),
  ]);

  return { ...paginated(records.map(toProductSummary), total, query.page, query.limit), facets, category };
}

export async function suggest(rawQuery: string | undefined): Promise<SearchSuggestions> {
  const q = (rawQuery ?? '').trim().slice(0, 100);
  if (q.length < 2) return { products: [], categories: [], brands: [] };
  const contains = { contains: q, mode: 'insensitive' as const };

  const [products, categories, brands] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, OR: [{ name: contains }, { nameKa: contains }, { brand: { name: contains } }] },
      include: { images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 }, brand: { select: { name: true } } },
      orderBy: [{ soldCount: 'desc' }, { id: 'asc' }],
      take: 6,
    }),
    prisma.category.findMany({
      where: { OR: [{ name: contains }, { nameKa: contains }] },
      include: { parent: { select: { name: true, nameKa: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      take: 4,
    }),
    prisma.brand.findMany({ where: { name: contains }, orderBy: { name: 'asc' }, take: 3 }),
  ]);

  return {
    products: products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: localized(p.name, p.nameKa),
      image: p.images[0]?.url ?? '',
      price: toMoney(p.price),
      brand: p.brand.name,
    })),
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: localized(c.name, c.nameKa),
      parentName: c.parent ? localized(c.parent.name, c.parent.nameKa) : null,
    })),
    brands: brands.map((b) => ({ id: b.id, slug: b.slug, name: b.name })),
  };
}

export async function productsByIds(ids: string[]): Promise<ProductSummary[]> {
  const unique = [...new Set(ids)].slice(0, 50);
  if (!unique.length) return [];
  const records = await prisma.product.findMany({
    where: { id: { in: unique }, isActive: true },
    include: productSummaryInclude,
  });
  const byId = new Map(records.map((r) => [r.id, r]));
  return unique.flatMap((id) => {
    const r = byId.get(id);
    return r ? [toProductSummary(r)] : [];
  });
}

export async function ratingBreakdown(productId: string) {
  const groups = await prisma.review.groupBy({
    by: ['rating'],
    where: { productId, isApproved: true },
    _count: { _all: true },
  });
  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const g of groups) {
    if (g.rating >= 1 && g.rating <= 5) breakdown[g.rating as 1 | 2 | 3 | 4 | 5] = g._count._all;
  }
  return breakdown;
}

export async function productDetailExtras(product: { id: string; categoryId: string }) {
  const [tree, breakdown] = await Promise.all([loadCategoryTree(), ratingBreakdown(product.id)]);
  const breadcrumbs = ancestors(tree, product.categoryId).map((c) => ({ id: c.id, name: localized(c.name, c.nameKa), slug: c.slug }));
  return { breadcrumbs, ratingBreakdown: breakdown };
}

export async function getProductBySlug(slug: string) {
  const existing = await prisma.product.findFirst({ where: { slug, isActive: true }, select: { id: true } });
  if (!existing) throw notFound('Product not found');
  const product = await prisma.product.update({
    where: { id: existing.id },
    data: { viewCount: { increment: 1 } },
    include: productDetailInclude,
  });
  return toProductDetail(product, await productDetailExtras(product));
}

export async function relatedProducts(slug: string): Promise<ProductSummary[]> {
  const product = await prisma.product.findFirst({ where: { slug, isActive: true }, select: { id: true, categoryId: true } });
  if (!product) throw notFound('Product not found');
  const LIMIT = 8;

  const sameCategory = await prisma.product.findMany({
    where: { isActive: true, categoryId: product.categoryId, id: { not: product.id } },
    include: productSummaryInclude,
    orderBy: [{ soldCount: 'desc' }, { id: 'asc' }],
    take: LIMIT,
  });
  const results = [...sameCategory];

  if (results.length < LIMIT) {
    const tree = await loadCategoryTree();
    const parentId = tree.byId.get(product.categoryId)?.parentId;
    if (parentId) {
      const exclude = [product.id, ...results.map((r) => r.id)];
      const siblings = await prisma.product.findMany({
        where: {
          isActive: true,
          categoryId: { in: descendantIds(tree, parentId) },
          id: { notIn: exclude },
        },
        include: productSummaryInclude,
        orderBy: [{ soldCount: 'desc' }, { id: 'asc' }],
        take: LIMIT - results.length,
      });
      results.push(...siblings);
    }
  }
  return results.map(toProductSummary);
}
