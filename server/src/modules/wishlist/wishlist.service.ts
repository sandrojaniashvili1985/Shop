import type { ProductSummary } from '@shop/shared';
import { notFound } from '../../lib/errors';
import { productSummaryInclude, toProductSummary } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';

const order = [{ createdAt: 'desc' as const }, { productId: 'asc' as const }];

export async function getWishlist(userId: string): Promise<ProductSummary[]> {
  const items = await prisma.wishlistItem.findMany({
    where: { userId, product: { isActive: true } },
    include: { product: { include: productSummaryInclude } },
    orderBy: order,
  });
  return items.map((i) => toProductSummary(i.product));
}

async function productIds(userId: string) {
  const items = await prisma.wishlistItem.findMany({
    where: { userId, product: { isActive: true } },
    select: { productId: true },
    orderBy: order,
  });
  return { productIds: items.map((i) => i.productId) };
}

export async function addToWishlist(userId: string, productId: string) {
  const product = await prisma.product.findFirst({ where: { id: productId, isActive: true }, select: { id: true } });
  if (!product) throw notFound('Product not found');
  await prisma.wishlistItem.createMany({ data: [{ userId, productId }], skipDuplicates: true });
  return productIds(userId);
}

export async function removeFromWishlist(userId: string, productId: string) {
  await prisma.wishlistItem.deleteMany({ where: { userId, productId } });
  return productIds(userId);
}

export async function mergeWishlist(userId: string, ids: string[]) {
  const products = await prisma.product.findMany({
    where: { id: { in: [...new Set(ids)] }, isActive: true },
    select: { id: true },
  });
  if (products.length) {
    await prisma.wishlistItem.createMany({
      data: products.map((p) => ({ userId, productId: p.id })),
      skipDuplicates: true,
    });
  }
  return getWishlist(userId);
}
