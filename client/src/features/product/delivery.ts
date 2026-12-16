import { DELIVERY_METHODS } from '@shop/shared';

const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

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
      m.minDays === m.maxDays ? dayFormatter.format(earliest) : `${dayFormatter.format(earliest)} – ${dayFormatter.format(latest)}`;
    return { ...m, window };
  });
}
