import { Prisma } from '@prisma/client';
import { z } from 'zod';
import type { ReviewInput } from '@shop/shared';
import { conflict, notFound } from '../../lib/errors';
import { reviewInclude, toReview } from '../../lib/mappers';
import { paginate, paginated } from '../../lib/pagination';
import { prisma, type Tx } from '../../lib/prisma';

export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sort: z.enum(['newest', 'highest', 'lowest', 'helpful']).default('newest'),
});
export type ReviewListQuery = z.output<typeof reviewListQuerySchema>;

const reviewOrder: Record<ReviewListQuery['sort'], Prisma.ReviewOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  highest: [{ rating: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
  lowest: [{ rating: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
  helpful: [{ helpfulCount: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
};

/** Recomputes ratingAvg (1 decimal) and reviewCount from approved reviews. */
export async function recalculateProductRating(db: Tx | typeof prisma, productId: string) {
  const agg = await db.review.aggregate({
    where: { productId, isApproved: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const avg = agg._avg.rating ?? 0;
  await db.product.update({
    where: { id: productId },
    data: { ratingAvg: Math.round(avg * 10) / 10, reviewCount: agg._count._all },
  });
}

async function activeProductId(slug: string) {
  const product = await prisma.product.findFirst({ where: { slug, isActive: true }, select: { id: true } });
  if (!product) throw notFound('Product not found');
  return product.id;
}

export async function listReviews(slug: string, query: ReviewListQuery) {
  const productId = await activeProductId(slug);
  const where = { productId, isApproved: true };
  const [records, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: reviewInclude,
      orderBy: reviewOrder[query.sort],
      ...paginate(query.page, query.limit),
    }),
    prisma.review.count({ where }),
  ]);
  return paginated(records.map(toReview), total, query.page, query.limit);
}

export async function createReview(userId: string, slug: string, input: ReviewInput) {
  const productId = await activeProductId(slug);
  const existing = await prisma.review.findUnique({ where: { productId_userId: { productId, userId } } });
  if (existing) throw conflict('You have already reviewed this product');

  const purchase = await prisma.orderItem.findFirst({
    where: { productId, order: { userId, status: { in: ['SHIPPED', 'DELIVERED'] } } },
    select: { id: true },
  });

  return prisma.$transaction(async (tx) => {
    const review = await tx.review.create({
      data: { productId, userId, ...input, isVerifiedPurchase: Boolean(purchase) },
      include: reviewInclude,
    });
    await recalculateProductRating(tx, productId);
    return toReview(review);
  });
}

export async function markHelpful(userId: string, reviewId: string) {
  const review = await prisma.review.findUnique({ where: { id: reviewId }, select: { id: true } });
  if (!review) throw notFound('Review not found');

  return prisma.$transaction(async (tx) => {
    const created = await tx.reviewVote.createMany({ data: [{ reviewId, userId }], skipDuplicates: true });
    if (created.count > 0) {
      const updated = await tx.review.update({ where: { id: reviewId }, data: { helpfulCount: { increment: 1 } } });
      return { helpfulCount: updated.helpfulCount };
    }
    const current = await tx.review.findUniqueOrThrow({ where: { id: reviewId }, select: { helpfulCount: true } });
    return { helpfulCount: current.helpfulCount };
  });
}
