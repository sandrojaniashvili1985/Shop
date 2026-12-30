import type { Coupon } from '@prisma/client';
import { computeCouponDiscount, type CouponResult } from '@shop/shared';
import { badRequest, notFound } from '../../lib/errors';
import { currentLocale } from '../../lib/lang';
import { toMoney, toMoneyOrNull } from '../../lib/mappers';
import { prisma, type Tx } from '../../lib/prisma';

const fmt = (n: number) => `${n.toFixed(2)} ₾`;

export function couponDescription(c: { type: Coupon['type']; value: number; minSubtotal: number | null }) {
  if (currentLocale() === 'ka') {
    const discount = c.type === 'PERCENT' ? `${c.value}% ფასდაკლება` : `${fmt(c.value)} ფასდაკლება`;
    return c.minSubtotal ? `${discount}, თუ შეკვეთა მინიმუმ ${fmt(c.minSubtotal)}-ია` : discount;
  }
  const base = c.type === 'PERCENT' ? `${c.value}% off your order` : `${fmt(c.value)} off your order`;
  return c.minSubtotal ? `${base} of ${fmt(c.minSubtotal)} or more` : base;
}

/**
 * Looks up an applicable coupon. Throws 404 for unknown/inactive/expired codes and 400 when the
 * subtotal is below the coupon minimum.
 */
export async function findApplicableCoupon(db: Tx | typeof prisma, rawCode: string, subtotal: number) {
  const code = rawCode.trim().toUpperCase();
  const coupon = await db.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt <= new Date())) {
    throw notFound('This coupon code is invalid or has expired');
  }
  const value = toMoney(coupon.value);
  const minSubtotal = toMoneyOrNull(coupon.minSubtotal);
  if (minSubtotal && subtotal < minSubtotal) {
    throw badRequest(`This coupon requires a minimum subtotal of ${fmt(minSubtotal)}`, undefined, 'COUPON_MIN_SUBTOTAL');
  }
  const discount = computeCouponDiscount({ type: coupon.type, value, minSubtotal }, subtotal);
  return { coupon, value, minSubtotal, discount };
}

export async function validateCoupon(code: string, subtotal: number): Promise<CouponResult> {
  const { coupon, value, minSubtotal, discount } = await findApplicableCoupon(prisma, code, subtotal);
  return {
    code: coupon.code,
    type: coupon.type,
    value,
    discount,
    description: couponDescription({ type: coupon.type, value, minSubtotal }),
  };
}
