import { CURRENCY } from '@shop/shared';

const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY });
const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatPrice = (value: number) => currencyFormatter.format(value);
export const formatCompact = (value: number) => compactFormatter.format(value);
export const formatDate = (iso: string | Date) => dateFormatter.format(new Date(iso));
export const formatDateTime = (iso: string | Date) => dateTimeFormatter.format(new Date(iso));

export function formatRelative(iso: string | Date) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years > 1 ? 's' : ''} ago`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatCardNumber(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

export function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function variantLabel(variant: { color: string | null; size: string | null } | null | undefined) {
  if (!variant) return null;
  return [variant.color, variant.size].filter(Boolean).join(' / ') || null;
}
