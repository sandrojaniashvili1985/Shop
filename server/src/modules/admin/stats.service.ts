import { ORDER_STATUSES, LOW_STOCK_THRESHOLD, type AdminStats, type OrderStatus } from '@shop/shared';
import type { Prisma } from '@prisma/client';
import { orderInclude, toMoney, toOrder } from '../../lib/mappers';
import { prisma } from '../../lib/prisma';

/** Cancelled, refunded and still unpaid online orders are not sales. */
export const soldOrderWhere = {
  status: { not: 'CANCELLED' },
  OR: [{ paymentStatus: 'PAID' }, { paymentMethod: 'COD', paymentStatus: 'PENDING' }],
} satisfies Prisma.OrderWhereInput;

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfUtcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

async function periodTotals(from: Date, to: Date) {
  const [agg, customers] = await Promise.all([
    prisma.order.aggregate({
      where: { createdAt: { gte: from, lt: to }, ...soldOrderWhere },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.user.count({ where: { role: 'USER', createdAt: { gte: from, lt: to } } }),
  ]);
  return { revenue: agg._sum.total ? toMoney(agg._sum.total) : 0, orders: agg._count._all, customers };
}

export async function getStats(rangeDays: number): Promise<AdminStats> {
  const now = new Date();
  const end = new Date(startOfUtcDay(now).getTime() + DAY_MS);
  const start = new Date(end.getTime() - rangeDays * DAY_MS);
  const prevStart = new Date(start.getTime() - rangeDays * DAY_MS);

  const [current, previous, lowStock, recent, rangeOrders, topSellers, statusGroups] = await Promise.all([
    periodTotals(start, end),
    periodTotals(prevStart, start),
    prisma.product.findMany({
      where: { isActive: true, stock: { lte: LOW_STOCK_THRESHOLD } },
      include: { images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 } },
      orderBy: [{ stock: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      take: 8,
    }),
    prisma.order.findMany({ include: orderInclude, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 5 }),
    prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end }, ...soldOrderWhere },
      select: { createdAt: true, total: true },
    }),
    prisma.$queryRaw<{ productId: string; revenue: number; units: number }[]>`
      SELECT oi."productId", SUM(oi."unitPrice" * oi."quantity")::float8 AS revenue, SUM(oi."quantity")::int AS units
      FROM "OrderItem" oi
      JOIN "Order" o ON o."id" = oi."orderId"
      WHERE o."status" <> 'CANCELLED'
        AND (o."paymentStatus" = 'PAID' OR (o."paymentMethod" = 'COD' AND o."paymentStatus" = 'PENDING'))
        AND oi."productId" IS NOT NULL
      GROUP BY oi."productId"
      ORDER BY revenue DESC, oi."productId" ASC
      LIMIT 5`,
    prisma.order.groupBy({ by: ['status'], where: { createdAt: { gte: start, lt: end } }, _count: { _all: true } }),
  ]);

  const topProductRows = await prisma.product.findMany({
    where: { id: { in: topSellers.map((t) => t.productId) } },
    include: { images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 } },
  });
  const productsById = new Map(topProductRows.map((p) => [p.id, p]));
  const topProducts = topSellers.flatMap((t) => {
    const p = productsById.get(t.productId);
    return p ? [{ id: p.id, name: p.name, image: p.images[0]?.url ?? '', soldCount: t.units, revenue: toMoney(t.revenue) }] : [];
  });

  const days = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    days.set(date, { date, revenue: 0, orders: 0 });
  }
  for (const o of rangeOrders) {
    const bucket = days.get(o.createdAt.toISOString().slice(0, 10));
    if (!bucket) continue;
    bucket.revenue += toMoney(o.total);
    bucket.orders += 1;
  }

  const ordersByStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  for (const g of statusGroups) ordersByStatus[g.status] = g._count._all;

  return {
    revenue: current.revenue,
    revenueChange: percentChange(current.revenue, previous.revenue),
    orders: current.orders,
    ordersChange: percentChange(current.orders, previous.orders),
    customers: current.customers,
    customersChange: percentChange(current.customers, previous.customers),
    averageOrderValue: current.orders ? toMoney(current.revenue / current.orders) : 0,
    lowStock: lowStock.map((p) => ({ id: p.id, name: p.name, slug: p.slug, stock: p.stock, image: p.images[0]?.url ?? '' })),
    recentOrders: recent.map((o) => toOrder(o, { withCustomer: true })),
    salesByDay: [...days.values()].map((d) => ({ ...d, revenue: toMoney(d.revenue) })),
    topProducts,
    ordersByStatus,
  };
}
