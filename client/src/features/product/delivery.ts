import { DELIVERY_METHODS } from '@shop/shared';
import { formatDay } from '@/lib/format';
import { t } from '@/lib/i18n';

export function addBusinessDays(from: Date, days: number) {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return date;
}

/** Delivery methods with an estimated arrival window computed from today. */
export function deliveryEstimates(from = new Date()) {
  return DELIVERY_METHODS.map((m) => {
    const earliest = addBusinessDays(from, m.minDays);
    const latest = addBusinessDays(from, m.maxDays);
    const window =
      m.minDays === m.maxDays ? formatDay(earliest) : `${formatDay(earliest)} – ${formatDay(latest)}`;
    return { ...m, label: t(m.label), description: t(m.description), window };
  });
}
