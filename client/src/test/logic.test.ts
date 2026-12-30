import { describe, expect, it } from 'vitest';
import { computeCouponDiscount, computeOrderTotals, discountPercent, productQuerySchema } from '@shop/shared';
import { formatDate, formatDay, formatPrice, variantLabel } from '@/lib/format';

describe('shared pricing', () => {
  it('applies free standard shipping above the threshold only', () => {
    expect(computeOrderTotals({ subtotal: 99.99, deliveryMethod: 'standard' }).shipping).toBe(5.99);
    expect(computeOrderTotals({ subtotal: 100, deliveryMethod: 'standard' }).shipping).toBe(0);
    expect(computeOrderTotals({ subtotal: 300, deliveryMethod: 'express' }).shipping).toBe(14.99);
  });

  it('subtracts the discount and adds no tax on top of the price', () => {
    const totals = computeOrderTotals({ subtotal: 120, discount: 20, deliveryMethod: 'standard' });
    expect(totals).toEqual({ subtotal: 120, discount: 20, shipping: 0, tax: 0, total: 100 });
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

describe('product query parsing', () => {
  it('parses URL-style params with defaults', () => {
    const q = productQuerySchema.parse({ brands: 'a,b', inStock: 'true', minPrice: '10', page: '2' });
    expect(q).toMatchObject({ brands: ['a', 'b'], inStock: true, minPrice: 10, page: 2, sort: 'popular', limit: 12 });
  });
});

describe('formatters', () => {
  // The default language is Georgian.
  it('writes dates and prices for Georgian readers', () => {
    expect(formatDate(new Date(2027, 0, 5))).toBe('5 იან 2027');
    expect(formatDay(new Date(2027, 8, 5))).toBe('კვი 5 სექ');
    expect(formatPrice(1234.5)).toBe('1,234.50\u00a0₾');
  });

  it('builds variant labels from color and size', () => {
    expect(variantLabel({ color: 'Black', size: 'M' })).toBe('Black / M');
    expect(variantLabel({ color: null, size: 'L' })).toBe('L');
    expect(variantLabel(null)).toBeNull();
  });
});
