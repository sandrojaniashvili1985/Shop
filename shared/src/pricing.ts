import { DELIVERY_METHODS, FREE_SHIPPING_THRESHOLD, TAX_RATE, type CouponType, type DeliveryMethodId } from './constants';

export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function discountPercent(price: number, compareAtPrice?: number | null) {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function computeCouponDiscount(
  coupon: { type: CouponType; value: number; minSubtotal?: number | null } | null | undefined,
  subtotal: number,
) {
  if (!coupon) return 0;
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) return 0;
  const raw = coupon.type === 'PERCENT' ? (subtotal * coupon.value) / 100 : coupon.value;
  return roundMoney(Math.min(raw, subtotal));
}

export function shippingCost(deliveryMethod: DeliveryMethodId, subtotal: number) {
  const method = DELIVERY_METHODS.find((m) => m.id === deliveryMethod) ?? DELIVERY_METHODS[0];
  if (method.id === 'standard' && subtotal >= FREE_SHIPPING_THRESHOLD) return 0;
  return method.price;
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}

export function computeOrderTotals(input: {
  subtotal: number;
  discount?: number;
  deliveryMethod?: DeliveryMethodId;
}): OrderTotals {
  const subtotal = roundMoney(input.subtotal);
  const discount = roundMoney(Math.min(input.discount ?? 0, subtotal));
  const shipping = subtotal === 0 ? 0 : shippingCost(input.deliveryMethod ?? 'standard', subtotal);
  const tax = roundMoney((subtotal - discount) * TAX_RATE);
  const total = roundMoney(subtotal - discount + shipping + tax);
  return { subtotal, discount, shipping, tax, total };
}
