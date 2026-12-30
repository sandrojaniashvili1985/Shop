import { locale, t } from './i18n';

const KA_MONTHS = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
const KA_WEEKDAYS: Record<string, string> = { Mon: 'ორშ', Tue: 'სამ', Wed: 'ოთხ', Thu: 'ხუთ', Fri: 'პარ', Sat: 'შაბ', Sun: 'კვი' };

/** Chrome has no Georgian dates and numbers built in and silently uses English, so the names are filled in here. */
export function dateFormat(options: Intl.DateTimeFormatOptions): (date: Date) => string {
  const formatter = new Intl.DateTimeFormat('en-GB', options);
  if (locale !== 'ka') return (date) => formatter.format(date);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'numeric', timeZone: options.timeZone });
  return (date) =>
    formatter
      .formatToParts(date)
      .map(({ type, value }) => {
        if (type === 'month') return KA_MONTHS[Number(month.format(date)) - 1];
        return type === 'weekday' ? KA_WEEKDAYS[value] : value;
      })
      .join('');
}

const amountFormatter = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numberFormatter = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const compactFormatter = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });
const formatShortDate = dateFormat({ month: 'short', day: 'numeric', year: 'numeric' });
const formatShortDateTime = dateFormat({ month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const formatPrice = (value: number) => (Number.isInteger(value) ? `${numberFormatter.format(value)} ₾` : `${amountFormatter.format(value)} ₾`).replace(/\s/g, '\u00a0');
export const formatNumber = (value: number) => numberFormatter.format(value);
/** e.g. "Tue 5 Jan" */
export const formatDay = dateFormat({ weekday: 'short', month: 'short', day: 'numeric' });
export function formatCompact(value: number) {
  if (locale !== 'ka' || Math.abs(value) < 1000) return compactFormatter.format(value);
  return Math.abs(value) < 999_950 ? `${numberFormatter.format(value / 1000)} ათ.` : `${numberFormatter.format(value / 1_000_000)} მლნ`;
}
export const formatDate = (iso: string | Date) => formatShortDate(new Date(iso));
export const formatDateTime = (iso: string | Date) => formatShortDateTime(new Date(iso));

export function formatRelative(iso: string | Date) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days < 1) return t('Today');
  if (days === 1) return t('Yesterday');
  if (days < 30) return t('{count} days ago', { count: days });
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? t('1 month ago') : t('{count} months ago', { count: months });
  const years = Math.floor(months / 12);
  return years === 1 ? t('1 year ago') : t('{count} years ago', { count: years });
}

/** Georgian nouns stay singular after a number: "3 ნივთი". */
export function pluralize(count: number, singular: string, plural = `${singular}s`) {
  if (locale === 'ka') return `${count} ${t(singular)}`;
  return `${count} ${count === 1 ? singular : plural}`;
}

export function variantLabel(variant: { color: string | null; size: string | null } | null | undefined) {
  if (!variant) return null;
  return [variant.color, variant.size].filter(Boolean).join(' / ') || null;
}
