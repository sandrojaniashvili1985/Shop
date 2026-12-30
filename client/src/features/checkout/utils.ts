import { DELIVERY_METHODS, type DeliveryMethodId } from '@shop/shared';
import { formatDay } from '@/lib/format';
import { t } from '@/lib/i18n';

export type CardBrand = 'Visa' | 'Mastercard' | 'Amex' | 'Discover';

function addDays(from: Date, days: number) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d;
}

/** Human-readable delivery window for a method, matching the server's createdAt + min/max days estimate. */
export function deliveryWindow(methodId: DeliveryMethodId, from = new Date()) {
  const method = DELIVERY_METHODS.find((m) => m.id === methodId) ?? DELIVERY_METHODS[0];
  const start = formatDay(addDays(from, method.minDays));
  const end = formatDay(addDays(from, method.maxDays));
  return start === end ? start : `${start} – ${end}`;
}

export function getDeliveryMethod(id: DeliveryMethodId) {
  const method = DELIVERY_METHODS.find((m) => m.id === id) ?? DELIVERY_METHODS[0];
  return { ...method, label: t(method.label), description: t(method.description) };
}
