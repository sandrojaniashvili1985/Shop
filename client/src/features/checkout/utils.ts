import { DELIVERY_METHODS, type DeliveryMethodId } from '@shop/shared';

export type CardBrand = 'Visa' | 'Mastercard' | 'Amex' | 'Discover';

export function detectCardBrand(cardNumber: string): CardBrand | null {
  const digits = cardNumber.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9]|622)/.test(digits)) return 'Discover';
  return null;
}

export const cardMaxDigits = (brand: CardBrand | null) => (brand === 'Amex' ? 15 : brand ? 16 : 19);

export const last4 = (cardNumber: string) => cardNumber.replace(/\D/g, '').slice(-4);

const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

function addDays(from: Date, days: number) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d;
}

/** Human-readable delivery window for a method, matching the server's createdAt + min/max days estimate. */
export function deliveryWindow(methodId: DeliveryMethodId, from = new Date()) {
  const method = DELIVERY_METHODS.find((m) => m.id === methodId) ?? DELIVERY_METHODS[0];
  const start = dayFormatter.format(addDays(from, method.minDays));
  const end = dayFormatter.format(addDays(from, method.maxDays));
  return start === end ? start : `${start} – ${end}`;
}

export const getDeliveryMethod = (id: DeliveryMethodId) => DELIVERY_METHODS.find((m) => m.id === id) ?? DELIVERY_METHODS[0];
