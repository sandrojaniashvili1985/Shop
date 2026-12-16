import { describe, expect, it } from 'vitest';
import { computeCouponDiscount, computeOrderTotals, discountPercent, paymentSchema, productQuerySchema } from '@shop/shared';
import { formatCardNumber, formatExpiry, variantLabel } from '@/lib/format';

describe('shared pricing', () => {
  it('applies free standard shipping above the threshold only', () => {
    expect(computeOrderTotals({ subtotal: 99.99, deliveryMethod: 'standard' }).shipping).toBe(5.99);
    expect(computeOrderTotals({ subtotal: 100, deliveryMethod: 'standard' }).shipping).toBe(0);
    expect(computeOrderTotals({ subtotal: 300, deliveryMethod: 'express' }).shipping).toBe(14.99);
  });

  it('taxes the discounted subtotal and rounds to cents', () => {
    const totals = computeOrderTotals({ subtotal: 120, discount: 20, deliveryMethod: 'standard' });
    expect(totals).toEqual({ subtotal: 120, discount: 20, shipping: 0, tax: 8, total: 108 });
  });

  it('respects coupon minimum subtotal and never discounts more than the subtotal', () => {
    expect(computeCouponDiscount({ type: 'FIXED', value: 20, minSubtotal: 150 }, 100)).toBe(0);
    expect(computeCouponDiscount({ type: 'FIXED', value: 20, minSubtotal: 150 }, 150)).toBe(20);
    expect(computeCouponDiscount({ type: 'PERCENT', value: 15 }, 80)).toBe(12);
    expect(computeCouponDiscount({ type: 'FIXED', value: 50 }, 30)).toBe(30);
  });

  it('computes discount percentage only for real markdowns', () => {
    expect(discountPercent(75, 100)).toBe(25);
    expect(discountPercent(100, 80)).toBe(0);
    expect(discountPercent(100, null)).toBe(0);
  });
});

describe('payment validation', () => {
  const valid = { cardName: 'Jamie Carter', cardNumber: '4242 4242 4242 4242', expiry: '12/39', cvc: '123' };

  it('accepts a Luhn-valid card and strips spaces', () => {
    const parsed = paymentSchema.parse(valid);
    expect(parsed.cardNumber).toBe('4242424242424242');
  });

  it('rejects invalid card numbers and expired cards', () => {
    expect(paymentSchema.safeParse({ ...valid, cardNumber: '4242 4242 4242 4241' }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...valid, expiry: '01/20' }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...valid, expiry: '13/30' }).success).toBe(false);
  });
});

describe('product query parsing', () => {
  it('parses URL-style params with defaults', () => {
    const q = productQuerySchema.parse({ brands: 'a,b', inStock: 'true', minPrice: '10', page: '2' });
    expect(q).toMatchObject({ brands: ['a', 'b'], inStock: true, minPrice: 10, page: 2, sort: 'popular', limit: 12 });
  });
});

describe('formatters', () => {
  it('formats card numbers and expiry dates while typing', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42a42')).toBe('4242');
    expect(formatExpiry('1229')).toBe('12/29');
    expect(formatExpiry('1')).toBe('1');
  });

  it('builds variant labels from color and size', () => {
    expect(variantLabel({ color: 'Black', size: 'M' })).toBe('Black / M');
    expect(variantLabel({ color: null, size: 'L' })).toBe('L');
    expect(variantLabel(null)).toBeNull();
  });
});
