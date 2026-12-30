import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import type { CardBrand } from '../utils';

const styles: Record<CardBrand, string> = {
  Visa: 'bg-[#1a1f71] text-white italic',
  Mastercard: 'bg-[#eb001b] text-white',
  Amex: 'bg-[#2e77bc] text-white',
  Discover: 'bg-[#ff6000] text-white',
};

const labels: Record<CardBrand, string> = { Visa: 'VISA', Mastercard: 'MC', Amex: 'AMEX', Discover: 'DISC' };

/** Small wordmark-style badge for a card brand. */
export function CardBrandMark({ brand, className }: { brand: string | null; className?: string }) {
  const known = brand && brand in styles ? (brand as CardBrand) : null;
  return (
    <span
      className={cn(
        'inline-flex h-6 min-w-10 items-center justify-center rounded-md px-1.5 text-[10px] font-extrabold tracking-wider',
        known ? styles[known] : 'bg-slate-200 text-slate-600',
        className,
      )}
      title={brand ?? t('Card')}
    >
      {known ? labels[known] : 'CARD'}
    </span>
  );
}
