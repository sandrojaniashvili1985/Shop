export const CURRENCY = 'GEL';
/** Product prices are final (any VAT is already inside them), so nothing is added at checkout. */
export const TAX_RATE = 0;
export const FREE_SHIPPING_THRESHOLD = 100;
export const LOW_STOCK_THRESHOLD = 5;
export const NEW_ARRIVAL_DAYS = 30;
export const MAX_CART_QUANTITY = 10;

export const ROLES = ['USER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const LOCALES = ['ka', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ka';

/** CARD and INSTALLMENT are paid on the bank's page; COD is paid to the courier. */
export const PAYMENT_METHODS = ['CARD', 'INSTALLMENT', 'COD'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ORDER_STATUSES = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const COUPON_TYPES = ['PERCENT', 'FIXED'] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Highest Rated' },
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number]['value'];
export const SORT_VALUES = SORT_OPTIONS.map((o) => o.value) as [SortOption, ...SortOption[]];

/** Delivery prices are in the store currency (GEL). Change prices and terms here. */
export const DELIVERY_METHODS = [
  { id: 'standard', label: 'Standard Delivery', description: '3–5 business days', price: 5.99, minDays: 3, maxDays: 5 },
  { id: 'express', label: 'Express Delivery', description: '1–2 business days', price: 14.99, minDays: 1, maxDays: 2 },
  { id: 'nextday', label: 'Next-Day Delivery', description: 'Order before 2pm', price: 24.99, minDays: 1, maxDays: 1 },
] as const;
export type DeliveryMethodId = (typeof DELIVERY_METHODS)[number]['id'];
export const DELIVERY_METHOD_IDS = DELIVERY_METHODS.map((d) => d.id) as [DeliveryMethodId, ...DeliveryMethodId[]];

export const RETURN_POLICY_DAYS = 30;

export const PAGE_SIZE_OPTIONS = [12, 24, 48] as const;
export const DEFAULT_PAGE_SIZE = 12;
