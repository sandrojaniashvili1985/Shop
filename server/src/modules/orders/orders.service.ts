import type { OrderStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { checkoutSchema, computeOrderTotals, roundMoney } from '@shop/shared';
import { randomAlnum } from '../../lib/crypto';
import { AppError, badRequest, conflict, notFound, paymentDeclined } from '../../lib/errors';
import { orderInclude, toMoney, toOrder, variantLabel } from '../../lib/mappers';
import { paginate, paginated } from '../../lib/pagination';
import { prisma, type Tx } from '../../lib/prisma';
import { findApplicableCoupon } from '../coupons/coupons.service';

export type CheckoutData = z.output<typeof checkoutSchema>;

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };
const CANCELLABLE: OrderStatus[] = ['PENDING', 'PROCESSING'];

export function detectCardBrand(cardNumber: string) {
  const n = cardNumber.replace(/\D/g, '');
  if (n.startsWith('4')) return 'Visa';
  const two = Number(n.slice(0, 2));
  const four = Number(n.slice(0, 4));
  if ((two >= 51 && two <= 55) || (four >= 2221 && four <= 2720)) return 'Mastercard';
  if (two === 34 || two === 37) return 'Amex';
  if (n.startsWith('6011') || n.startsWith('65')) return 'Discover';
  return 'Card';
}

function orderNumberPrefix(date = new Date()) {
  const yy = String(date.getUTCFullYear() % 100).padStart(2, '0');
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `SH-${yy}${mm}${dd}-`;
}

async function generateOrderNumber(tx: Tx) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = `${orderNumberPrefix()}${randomAlnum(4)}`;
    const exists = await tx.order.findUnique({ where: { orderNumber: candidate }, select: { id: true } });
    if (!exists) return candidate;
  }
  throw new AppError(500, 'Could not generate an order number');
}

/** Keeps product.stock equal to the sum of its variants' stock (no-op for products without variants). */
async function syncVariantStock(tx: Tx, productId: string) {
  const agg = await tx.productVariant.aggregate({ where: { productId }, _sum: { stock: true }, _count: { _all: true } });
  if (agg._count._all > 0) await tx.product.update({ where: { id: productId }, data: { stock: agg._sum.stock ?? 0 } });
  return agg._count._all > 0;
}

type StockItem = { productId: string | null; variantId: string | null; quantity: number; name: string };

/** Atomically decrements stock (and bumps soldCount); throws 409 if any line no longer has enough stock. */
async function decrementStock(tx: Tx, items: StockItem[]) {
  for (const item of items) {
    if (!item.productId) continue;
    const outOfStock = conflict(`Sorry, "${item.name}" no longer has enough stock`);
    if (item.variantId) {
      const { count } = await tx.productVariant.updateMany({
        where: { id: item.variantId, productId: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (count === 0) throw outOfStock;
      await syncVariantStock(tx, item.productId);
      await tx.product.update({ where: { id: item.productId }, data: { soldCount: { increment: item.quantity } } });
    } else {
      const { count } = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity }, soldCount: { increment: item.quantity } },
      });
      if (count === 0) throw outOfStock;
    }
  }
}

/** Returns ordered quantities to stock and reverses soldCount. */
export async function restockItems(tx: Tx, items: StockItem[]) {
  for (const item of items) {
    if (!item.productId) continue;
    const product = await tx.product.findUnique({ where: { id: item.productId }, select: { soldCount: true } });
    if (!product) continue;
    if (item.variantId) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId, productId: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    const hasVariants = await syncVariantStock(tx, item.productId);
    await tx.product.update({
      where: { id: item.productId },
      data: {
        ...(!hasVariants && { stock: { increment: item.quantity } }),
        soldCount: Math.max(0, product.soldCount - item.quantity),
      },
    });
  }
}

const orderItemsForStock = (items: { productId: string | null; variantId: string | null; quantity: number; name: string }[]) =>
  items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity, name: i.name }));

export async function createOrder(userId: string, input: CheckoutData) {
  const combined = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
  for (const item of input.items) {
    const key = `${item.productId}:${item.variantId ?? ''}`;
    const existing = combined.get(key);
    if (existing) existing.quantity += item.quantity;
    else combined.set(key, { productId: item.productId, variantId: item.variantId ?? null, quantity: item.quantity });
  }
  const lines = [...combined.values()];

  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { id: { in: lines.map((l) => l.productId) } },
      include: { images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 1 }, variants: true },
    });
    const byId = new Map(products.map((p) => [p.id, p]));

    const priced = lines.map((line) => {
      const product = byId.get(line.productId);
      if (!product || !product.isActive) {
        throw conflict(product ? `"${product.name}" is no longer available` : 'A product in your cart is no longer available');
      }
      let variant: (typeof product.variants)[number] | null = null;
      if (product.variants.length > 0) {
        if (!line.variantId) throw badRequest(`Please select an option for "${product.name}"`);
        variant = product.variants.find((v) => v.id === line.variantId) ?? null;
        if (!variant) throw conflict(`The selected option for "${product.name}" is no longer available`);
      }
      const label = variantLabel(variant);
      const displayName = label ? `${product.name} (${label})` : product.name;
      const available = variant ? variant.stock : product.stock;
      if (available < line.quantity) {
        throw conflict(
          available <= 0
            ? `"${displayName}" is out of stock`
            : `Only ${available} left in stock for "${displayName}"`,
        );
      }
      const unitPrice = toMoney(product.price);
      return {
        productId: product.id,
        variantId: variant?.id ?? null,
        productSlug: product.slug,
        name: product.name,
        displayName,
        image: product.images[0]?.url ?? '',
        variantLabel: label,
        unitPrice,
        quantity: line.quantity,
      };
    });

    const subtotal = roundMoney(priced.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));

    let couponId: string | null = null;
    let couponCode: string | null = null;
    let discount = 0;
    if (input.couponCode) {
      try {
        const applied = await findApplicableCoupon(tx, input.couponCode, subtotal);
        couponId = applied.coupon.id;
        couponCode = applied.coupon.code;
        discount = applied.discount;
      } catch (err) {
        if (err instanceof AppError) throw badRequest(err.message, { couponCode: [err.message] }, 'INVALID_COUPON');
        throw err;
      }
    }

    const totals = computeOrderTotals({ subtotal, discount, deliveryMethod: input.deliveryMethod });

    // Mock payment gateway: cards ending in 0002 are always declined.
    const cardNumber = input.payment.cardNumber;
    if (cardNumber.endsWith('0002')) throw paymentDeclined('Your card was declined');

    await decrementStock(
      tx,
      priced.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity, name: i.displayName })),
    );

    const address = input.shippingAddress;
    const order = await tx.order.create({
      data: {
        orderNumber: await generateOrderNumber(tx),
        userId,
        email: input.email,
        subtotal: totals.subtotal,
        discount: totals.discount,
        shipping: totals.shipping,
        tax: totals.tax,
        total: totals.total,
        couponId,
        couponCode,
        deliveryMethod: input.deliveryMethod,
        paymentLast4: cardNumber.slice(-4),
        paymentBrand: detectCardBrand(cardNumber),
        notes: input.notes || null,
        shippingAddress: {
          fullName: address.fullName,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2 || null,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
        },
        items: {
          create: priced.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            productSlug: i.productSlug,
            name: i.name,
            image: i.image,
            variantLabel: i.variantLabel,
            unitPrice: i.unitPrice,
            quantity: i.quantity,
          })),
        },
      },
      include: orderInclude,
    });

    await tx.cartItem.deleteMany({
      where: { userId, OR: priced.map((i) => ({ productId: i.productId, variantId: i.variantId })) },
    });

    return toOrder(order);
  }, TX_OPTIONS);
}

export async function listOrders(userId: string, page: number, limit: number) {
  const where = { userId };
  const [records, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...paginate(page, limit),
    }),
    prisma.order.count({ where }),
  ]);
  return paginated(records.map((o) => toOrder(o)), total, page, limit);
}

export async function getOrder(user: { id: string; role: string }, id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!order || (order.userId !== user.id && user.role !== 'ADMIN')) throw notFound('Order not found');
  return toOrder(order, { withCustomer: user.role === 'ADMIN' && order.userId !== user.id });
}

export async function cancelOrder(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id, userId }, include: { items: true } });
    if (!order) throw notFound('Order not found');
    const { count } = await tx.order.updateMany({
      where: { id, status: { in: CANCELLABLE } },
      data: { status: 'CANCELLED' },
    });
    if (count === 0) throw badRequest('Only pending or processing orders can be cancelled', undefined, 'NOT_CANCELLABLE');
    await restockItems(tx, orderItemsForStock(order.items));
    return toOrder(await tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude }));
  }, TX_OPTIONS);
}

/** Admin status change. Cancelling restocks; re-opening a cancelled order takes the stock again (409 if unavailable). */
export async function updateOrderStatus(id: string, status: OrderStatus) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw notFound('Order not found');
    if (order.status !== status) {
      const { count } = await tx.order.updateMany({ where: { id, status: order.status }, data: { status } });
      if (count === 0) throw conflict('The order was modified concurrently, please retry');
      if (status === 'CANCELLED') await restockItems(tx, orderItemsForStock(order.items));
      else if (order.status === 'CANCELLED') await decrementStock(tx, orderItemsForStock(order.items));
    }
    return toOrder(await tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude }), { withCustomer: true });
  }, TX_OPTIONS);
}

export async function adminListOrders(params: {
  page: number;
  limit: number;
  q?: string;
  status?: OrderStatus;
}) {
  const where: Prisma.OrderWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.q) {
    where.OR = [
      { orderNumber: { contains: params.q, mode: 'insensitive' } },
      { email: { contains: params.q, mode: 'insensitive' } },
      { user: { email: { contains: params.q, mode: 'insensitive' } } },
    ];
  }
  const [records, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...paginate(params.page, params.limit),
    }),
    prisma.order.count({ where }),
  ]);
  return paginated(records.map((o) => toOrder(o, { withCustomer: true })), total, params.page, params.limit);
}

export async function adminGetOrder(id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw notFound('Order not found');
  return toOrder(order, { withCustomer: true });
}
