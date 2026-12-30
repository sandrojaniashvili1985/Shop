import type { PaymentOptions, InstallmentPlan } from '@shop/shared';
import { env } from '../../config/env';
import { AppError, badRequest, notFound, unauthorized } from '../../lib/errors';
import { orderInclude, toMoney, toOrder, type OrderRecord } from '../../lib/mappers';
import { orderAccessToken } from '../../lib/orderAccess';
import { prisma } from '../../lib/prisma';
import { emailAdminAboutLatePayment, emailAdminAboutOrder, emailOrderConfirmation } from '../notifications/emails';
import { restockItems } from '../orders/stock';
import * as bog from './bog.client';

const MINUTE_MS = 60_000;
/** How long the bank's page stays open. Instalments include a loan application, so they get longer. */
const TTL_MINUTES = { CARD: 20, INSTALLMENT: 60 };
/** Extra time before an unanswered payment is given up and its stock released. */
const GRACE_MS = 15 * MINUTE_MS;

const installmentsOn = bog.bogConfigured && env.BOG_INSTALLMENT_ENABLED;

export function paymentOptions(): PaymentOptions {
  return {
    methods: [
      ...(bog.bogConfigured ? (['CARD'] as const) : []),
      ...(installmentsOn ? (['INSTALLMENT'] as const) : []),
      ...(env.COD_ENABLED ? (['COD'] as const) : []),
    ],
    installmentClientId: installmentsOn ? (env.BOG_CLIENT_ID ?? null) : null,
  };
}

export const orderPageUrl = (orderId: string) => `${env.CLIENT_ORIGIN}/order/success/${orderId}?token=${orderAccessToken(orderId)}`;

/** Opens a payment at the bank for an order that has just been created and returns the page to send the customer to. */
export async function startPayment(order: OrderRecord, installment: InstallmentPlan | null) {
  const ttlMinutes = installment ? TTL_MINUTES.INSTALLMENT : TTL_MINUTES.CARD;
  try {
    const page = orderPageUrl(order.id);
    const bank = await bog.createBankOrder({
      orderId: order.id,
      total: toMoney(order.total),
      discount: toMoney(order.discount),
      delivery: toMoney(order.shipping),
      items: order.items.map((i) => ({
        productId: i.productId ?? i.id,
        name: i.variantLabel ? `${i.name} (${i.variantLabel})` : i.name,
        quantity: i.quantity,
        unitPrice: toMoney(i.unitPrice),
      })),
      callbackUrl: `${env.CLIENT_ORIGIN}/api/payments/bog/callback`,
      successUrl: page,
      failUrl: page,
      ttlMinutes,
      locale: order.locale === 'en' ? 'en' : 'ka',
      installment,
    });
    return await prisma.order.update({
      where: { id: order.id },
      data: {
        bankOrderId: bank.id,
        paymentUrl: bank.redirectUrl,
        paymentExpiresAt: new Date(Date.now() + ttlMinutes * MINUTE_MS),
      },
      include: orderInclude,
    });
  } catch (err) {
    console.error(`[payments] Could not open a payment for ${order.orderNumber}`, err);
    await closeUnpaidOrder(order.id);
    throw new AppError(502, 'The bank is not available right now. You have not been charged — please try again.', 'PAYMENT_UNAVAILABLE');
  }
}

/** Marks an unpaid order as failed and puts its items back in stock. Safe to call more than once. */
async function closeUnpaidOrder(orderId: string) {
  await prisma.$transaction(async (tx) => {
    const failed = await tx.order.updateMany({ where: { id: orderId, paymentStatus: 'PENDING' }, data: { paymentStatus: 'FAILED' } });
    if (failed.count === 0) return;
    const cancelled = await tx.order.updateMany({ where: { id: orderId, status: 'PENDING' }, data: { status: 'CANCELLED' } });
    if (cancelled.count === 0) return;
    await restockItems(tx, await tx.orderItem.findMany({ where: { orderId } }));
  });
}

async function markPaid(order: OrderRecord, receipt: bog.BankReceipt) {
  const last4 = receipt.payment_detail?.payer_identifier?.match(/(\d{4})$/)?.[1] ?? null;
  const brand = { visa: 'Visa', mc: 'Mastercard', amex: 'Amex' }[receipt.payment_detail?.card_type?.toLowerCase() ?? ''] ?? null;
  const { count } = await prisma.order.updateMany({
    where: { id: order.id, paymentStatus: { in: ['PENDING', 'FAILED'] } },
    data: { paymentStatus: 'PAID', paidAt: new Date(), paymentLast4: last4, paymentBrand: brand },
  });
  // The callback and the customer's own page can both report the payment; only the first one gets here.
  if (count === 0) return;
  const paid = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
  if (paid.status === 'CANCELLED') {
    // Paid after the order had been closed: the stock may be gone, so the shop has to decide.
    console.error(`[payments] ${paid.orderNumber} was paid after it had been cancelled`);
    emailAdminAboutLatePayment(paid);
    return;
  }
  if (paid.userId) {
    await prisma.cartItem.deleteMany({
      where: {
        userId: paid.userId,
        OR: paid.items.flatMap((i) => (i.productId ? [{ productId: i.productId, variantId: i.variantId }] : [])),
      },
    });
  }
  emailOrderConfirmation(paid);
  emailAdminAboutOrder(paid);
}

/** Asks the bank what happened to an order's payment and brings the order in line with the answer. */
async function syncWithBank(order: OrderRecord) {
  if (!order.bankOrderId) return;
  const receipt = await bog.getReceipt(order.bankOrderId);
  const status = receipt.order_status?.key?.toLowerCase();

  if (status === 'completed') {
    const amount = Number(receipt.purchase_units?.request_amount);
    const matches =
      receipt.external_order_id === order.id &&
      receipt.purchase_units?.currency_code === 'GEL' &&
      Math.abs(amount - toMoney(order.total)) < 0.005;
    if (!matches) {
      console.error(`[payments] The receipt ${order.bankOrderId} does not match order ${order.orderNumber}; left unpaid`);
      return;
    }
    await markPaid(order, receipt);
  } else if (status === 'rejected') {
    await closeUnpaidOrder(order.id);
  } else if (status === 'refunded') {
    await prisma.order.updateMany({ where: { id: order.id, paymentStatus: 'PAID' }, data: { paymentStatus: 'REFUNDED' } });
  }
}

/** The bank's notification. Its content is only a hint: the order is updated from the bank's receipt. */
export async function handleBankCallback(rawBody: unknown, signature: string | undefined) {
  if (!Buffer.isBuffer(rawBody) || !bog.isValidCallback(rawBody, signature)) throw unauthorized('Invalid signature');
  let bankOrderId: unknown;
  try {
    bankOrderId = (JSON.parse(rawBody.toString('utf8')) as { body?: { order_id?: unknown } }).body?.order_id;
  } catch {
    throw badRequest('Malformed callback');
  }
  if (typeof bankOrderId !== 'string') throw badRequest('Malformed callback');
  const order = await prisma.order.findUnique({ where: { bankOrderId }, include: orderInclude });
  if (order) await syncWithBank(order);
  else console.warn(`[payments] Callback for an unknown payment ${bankOrderId}`);
}

/** Called while the customer waits on the confirmation page, in case the bank's callback is late. */
export async function refreshPayment(order: OrderRecord): Promise<OrderRecord> {
  if (order.paymentStatus !== 'PENDING' || !order.bankOrderId) return order;
  try {
    await syncWithBank(order);
  } catch (err) {
    console.error(`[payments] Could not check ${order.orderNumber}`, err);
    return order;
  }
  return prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
}

/** Closes online orders whose payment window has passed, so their stock can be sold again. */
export async function closeExpiredPayments(now = new Date()) {
  const cutoff = new Date(now.getTime() - GRACE_MS);
  const orders = await prisma.order.findMany({
    where: {
      paymentStatus: 'PENDING',
      paymentMethod: { in: ['CARD', 'INSTALLMENT'] },
      OR: [
        { paymentExpiresAt: { lt: cutoff } },
        // The server stopped before the payment could be opened.
        { bankOrderId: null, createdAt: { lt: cutoff } },
      ],
    },
    include: orderInclude,
    take: 50,
  });
  for (const order of orders) {
    try {
      if (order.bankOrderId) {
        const status = (await bog.getReceipt(order.bankOrderId)).order_status?.key?.toLowerCase();
        // "processing" is still undecided (a loan application, for example): leave it for the next round.
        if (status !== 'created') {
          await syncWithBank(order);
          continue;
        }
      }
      await closeUnpaidOrder(order.id);
    } catch (err) {
      console.error(`[payments] Could not close ${order.orderNumber}`, err);
    }
  }
}

/** Full refund to the customer's card, started by an administrator. */
export async function refundOrder(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
  if (!order) throw notFound('Order not found');
  if (order.paymentMethod !== 'CARD' || order.paymentStatus !== 'PAID' || !order.bankOrderId) {
    throw badRequest('Only orders paid online by card can be refunded here', undefined, 'NOT_REFUNDABLE');
  }
  try {
    await bog.requestRefund(order.bankOrderId);
  } catch (err) {
    console.error(`[payments] Refund of ${order.orderNumber} failed`, err);
    throw new AppError(502, 'The bank did not accept the refund. Check the payment in the bank’s merchant panel.', 'REFUND_FAILED');
  }
  await syncWithBank(order).catch((err) => console.error(`[payments] Could not check the refund of ${order.orderNumber}`, err));
  return toOrder(await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude }), { withCustomer: true });
}
