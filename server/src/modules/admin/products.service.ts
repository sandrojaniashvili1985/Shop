import { Prisma } from '@prisma/client';
import { LOW_STOCK_THRESHOLD, type AdminProductInput, type AdminProductRow } from '@shop/shared';
import { randomAlnum } from '../../lib/crypto';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { productDetailInclude, toAdminProductDetail, toMoney, toMoneyOrNull } from '../../lib/mappers';
import { paginate, paginated } from '../../lib/pagination';
import { prisma, type Tx } from '../../lib/prisma';
import { slugify, uniqueSlug } from '../../lib/slugify';
import { descendantIds, loadCategoryTree } from '../categories/categories.service';
import { productDetailExtras } from '../products/products.service';

export interface AdminProductListQuery {
  page: number;
  limit: number;
  q?: string;
  category?: string;
  status?: 'active' | 'inactive' | 'lowstock' | 'outofstock';
}

export async function listProducts(query: AdminProductListQuery) {
  const and: Prisma.ProductWhereInput[] = [];
  if (query.q) {
    const contains = { contains: query.q, mode: 'insensitive' as const };
    and.push({ OR: [{ name: contains }, { nameKa: contains }, { slug: contains }, { variants: { some: { sku: contains } } }] });
  }
  if (query.category) {
    const tree = await loadCategoryTree();
    const category = tree.byId.get(query.category) ?? tree.bySlug.get(query.category);
    and.push({ categoryId: { in: category ? descendantIds(tree, category.id) : [] } });
  }
  switch (query.status) {
    case 'active':
      and.push({ isActive: true });
      break;
    case 'inactive':
      and.push({ isActive: false });
      break;
    case 'lowstock':
      and.push({ stock: { gt: 0, lte: LOW_STOCK_THRESHOLD } });
      break;
    case 'outofstock':
      and.push({ stock: { lte: 0 } });
      break;
  }
  const where: Prisma.ProductWhereInput = { AND: and };
  const [records, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 },
        category: { select: { name: true } },
        brand: { select: { name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...paginate(query.page, query.limit),
    }),
    prisma.product.count({ where }),
  ]);
  const items: AdminProductRow[] = records.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    image: p.images[0]?.url ?? '',
    price: toMoney(p.price),
    compareAtPrice: toMoneyOrNull(p.compareAtPrice),
    stock: p.stock,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    category: p.category.name,
    brand: p.brand.name,
    soldCount: p.soldCount,
    createdAt: p.createdAt.toISOString(),
  }));
  return paginated(items, total, query.page, query.limit);
}

export async function getProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: productDetailInclude });
  if (!product) throw notFound('Product not found');
  return toAdminProductDetail(product, await productDetailExtras(product));
}

async function assertReferences(input: AdminProductInput) {
  const [category, brand] = await Promise.all([
    prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } }),
    prisma.brand.findUnique({ where: { id: input.brandId }, select: { id: true } }),
  ]);
  const details: Record<string, string[]> = {};
  if (!category) details.categoryId = ['Category not found'];
  if (!brand) details.brandId = ['Brand not found'];
  if (Object.keys(details).length) throw badRequest('Invalid category or brand', details);
}

async function resolveSlug(input: AdminProductInput, currentId?: string) {
  const taken = async (slug: string) =>
    Boolean(await prisma.product.findFirst({ where: { slug, ...(currentId && { id: { not: currentId } }) }, select: { id: true } }));
  if (input.slug) {
    if (await taken(input.slug)) throw conflict('Another product already uses this slug');
    return input.slug;
  }
  if (currentId) {
    const current = await prisma.product.findUnique({ where: { id: currentId }, select: { slug: true } });
    if (current) return current.slug;
  }
  return uniqueSlug(slugify(input.name), taken);
}

async function generateSku(tx: Tx, slug: string) {
  const prefix = slug.replace(/-/g, '').toUpperCase().slice(0, 8) || 'SKU';
  for (;;) {
    const sku = `${prefix}-${randomAlnum(6)}`;
    if (!(await tx.productVariant.findUnique({ where: { sku }, select: { id: true } }))) return sku;
  }
}

const variantFields = (v: AdminProductInput['variants'][number]) => ({
  color: v.color || null,
  colorHex: v.colorHex || null,
  size: v.size || null,
  stock: v.stock,
});

function productFields(input: AdminProductInput, slug: string) {
  return {
    name: input.name,
    slug,
    shortDescription: input.shortDescription || null,
    description: input.description,
    nameKa: input.nameKa || null,
    shortDescriptionKa: input.shortDescriptionKa || null,
    descriptionKa: input.descriptionKa || null,
    price: input.price,
    compareAtPrice: input.compareAtPrice ?? null,
    stock: input.variants.length ? input.variants.reduce((sum, v) => sum + v.stock, 0) : input.stock,
    specs: input.specs as Prisma.InputJsonValue,
    isFeatured: input.isFeatured,
    isActive: input.isActive,
    categoryId: input.categoryId,
    brandId: input.brandId,
  };
}

const imageRows = (input: AdminProductInput) =>
  input.images.map((url, index) => ({ url, alt: input.name, sortOrder: index }));

export async function createProduct(input: AdminProductInput) {
  await assertReferences(input);
  const slug = await resolveSlug(input);
  const id = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: { ...productFields(input, slug), images: { create: imageRows(input) } },
    });
    for (const v of input.variants) {
      await tx.productVariant.create({ data: { ...variantFields(v), productId: product.id, sku: await generateSku(tx, slug) } });
    }
    return product.id;
  });
  return getProduct(id);
}

export async function updateProduct(id: string, input: AdminProductInput) {
  const existing = await prisma.product.findUnique({ where: { id }, include: { variants: { select: { id: true } } } });
  if (!existing) throw notFound('Product not found');
  await assertReferences(input);
  const slug = await resolveSlug(input, id);
  const existingIds = new Set(existing.variants.map((v) => v.id));
  const keepIds = input.variants.flatMap((v) => (v.id && existingIds.has(v.id) ? [v.id] : []));

  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: productFields(input, slug) });
    await tx.productImage.deleteMany({ where: { productId: id } });
    await tx.productImage.createMany({ data: imageRows(input).map((img) => ({ ...img, productId: id })) });
    await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keepIds } } });
    for (const v of input.variants) {
      if (v.id && existingIds.has(v.id)) {
        await tx.productVariant.update({ where: { id: v.id }, data: variantFields(v) });
      } else {
        await tx.productVariant.create({ data: { ...variantFields(v), productId: id, sku: await generateSku(tx, slug) } });
      }
    }
  });
  return getProduct(id);
}

export async function deleteProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, _count: { select: { orderItems: true } } } });
  if (!product) throw notFound('Product not found');
  if (product._count.orderItems > 0) {
    await prisma.product.update({ where: { id }, data: { isActive: false } });
  } else {
    await prisma.product.delete({ where: { id } });
  }
}
