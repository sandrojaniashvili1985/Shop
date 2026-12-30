import type { Prisma, Role } from '@prisma/client';
import type {
  AdminCoupon,
  AdminCouponInput,
  AdminReviewRow,
  AdminUserRow,
} from '@shop/shared';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { toAdminCoupon, toContactMessage, toMoney, toReview, toUser } from '../../lib/mappers';
import { paginate, paginated } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { soldOrderWhere } from './stats.service';
import { recalculateProductRating } from '../products/reviews.service';

/* ------------------------------ Users ----------------------------- */

const userInclude = { _count: { select: { orders: true } } } satisfies Prisma.UserInclude;

async function spentByUser(userIds: string[]) {
  const groups = await prisma.order.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, ...soldOrderWhere },
    _sum: { total: true },
  });
  // Guest orders have no user and are never selected here.
  return new Map(groups.map((g) => [g.userId ?? '', g._sum.total ? toMoney(g._sum.total) : 0]));
}

function toAdminUserRow(
  u: Prisma.UserGetPayload<{ include: typeof userInclude }>,
  spent: Map<string, number>,
): AdminUserRow {
  return { ...toUser(u), orderCount: u._count.orders, totalSpent: spent.get(u.id) ?? 0 };
}

export async function listUsers(page: number, limit: number, q?: string) {
  const where: Prisma.UserWhereInput = q
    ? {
        OR: [
          { email: { contains: q, mode: 'insensitive' } },
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, include: userInclude, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...paginate(page, limit) }),
    prisma.user.count({ where }),
  ]);
  const spent = await spentByUser(users.map((u) => u.id));
  return paginated(users.map((u) => toAdminUserRow(u, spent)), total, page, limit);
}

export async function updateUserRole(actorId: string, id: string, role: Role) {
  if (actorId === id) throw badRequest('You cannot change your own role', undefined, 'OWN_ROLE');
  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('User not found');
  const user = await prisma.user.update({ where: { id }, data: { role }, include: userInclude });
  return toAdminUserRow(user, await spentByUser([id]));
}

/* ----------------------------- Reviews ---------------------------- */

const adminReviewInclude = {
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
  product: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.ReviewInclude;

function toAdminReviewRow(r: Prisma.ReviewGetPayload<{ include: typeof adminReviewInclude }>): AdminReviewRow {
  return {
    ...toReview(r),
    isApproved: r.isApproved,
    product: r.product,
    user: { id: r.user.id, email: r.user.email },
  };
}

export async function listReviews(page: number, limit: number, status: 'all' | 'pending' | 'approved', q?: string) {
  const where: Prisma.ReviewWhereInput = {};
  if (status === 'pending') where.isApproved = false;
  if (status === 'approved') where.isApproved = true;
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { comment: { contains: q, mode: 'insensitive' } },
      { product: { name: { contains: q, mode: 'insensitive' } } },
      { user: { email: { contains: q, mode: 'insensitive' } } },
    ];
  }
  const [records, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: adminReviewInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...paginate(page, limit),
    }),
    prisma.review.count({ where }),
  ]);
  return paginated(records.map(toAdminReviewRow), total, page, limit);
}

export async function moderateReview(id: string, isApproved: boolean) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw notFound('Review not found');
    const review = await tx.review.update({ where: { id }, data: { isApproved }, include: adminReviewInclude });
    await recalculateProductRating(tx, review.productId);
    return toAdminReviewRow(review);
  });
}

export async function deleteReview(id: string) {
  await prisma.$transaction(async (tx) => {
    const review = await tx.review.findUnique({ where: { id }, select: { productId: true } });
    if (!review) throw notFound('Review not found');
    await tx.review.delete({ where: { id } });
    await recalculateProductRating(tx, review.productId);
  });
}

/* ----------------------------- Coupons ---------------------------- */

const couponInclude = { _count: { select: { orders: true } } } satisfies Prisma.CouponInclude;

function couponFields(input: AdminCouponInput) {
  let expiresAt: Date | null = null;
  if (input.expiresAt) {
    expiresAt = new Date(input.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) throw badRequest('Invalid expiry date', { expiresAt: ['Invalid date'] });
  }
  if (input.type === 'PERCENT' && input.value > 100) {
    throw badRequest('Percentage discounts cannot exceed 100%', { value: ['Must be at most 100'] });
  }
  return {
    code: input.code,
    type: input.type,
    value: input.value,
    minSubtotal: input.minSubtotal ?? null,
    isActive: input.isActive,
    expiresAt,
  };
}

async function assertCodeFree(code: string, currentId?: string) {
  const existing = await prisma.coupon.findFirst({ where: { code, ...(currentId && { id: { not: currentId } }) } });
  if (existing) throw conflict('A coupon with this code already exists');
}

export async function listCoupons(): Promise<AdminCoupon[]> {
  const coupons = await prisma.coupon.findMany({ include: couponInclude, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] });
  return coupons.map(toAdminCoupon);
}

export async function createCoupon(input: AdminCouponInput) {
  const data = couponFields(input);
  await assertCodeFree(data.code);
  return toAdminCoupon(await prisma.coupon.create({ data, include: couponInclude }));
}

export async function updateCoupon(id: string, input: AdminCouponInput) {
  const data = couponFields(input);
  if (!(await prisma.coupon.findUnique({ where: { id }, select: { id: true } }))) throw notFound('Coupon not found');
  await assertCodeFree(data.code, id);
  return toAdminCoupon(await prisma.coupon.update({ where: { id }, data, include: couponInclude }));
}

export async function deleteCoupon(id: string) {
  const { count } = await prisma.coupon.deleteMany({ where: { id } });
  if (count === 0) throw notFound('Coupon not found');
}

/* ----------------------------- Messages --------------------------- */

export async function listMessages(page: number, limit: number) {
  const [records, total] = await Promise.all([
    prisma.contactMessage.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...paginate(page, limit) }),
    prisma.contactMessage.count(),
  ]);
  return paginated(records.map(toContactMessage), total, page, limit);
}

export async function markMessageRead(id: string) {
  const existing = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Message not found');
  return toContactMessage(await prisma.contactMessage.update({ where: { id }, data: { isRead: true } }));
}
