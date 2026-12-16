import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';

interface PriceProps {
  price: number;
  compareAtPrice?: number | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showSavings?: boolean;
}

const sizes = {
  sm: ['text-sm', 'text-xs'],
  md: ['text-base', 'text-sm'],
  lg: ['text-xl', 'text-base'],
  xl: ['text-3xl', 'text-lg'],
};

export function Price({ price, compareAtPrice, size = 'md', className, showSavings }: PriceProps) {
  const onSale = !!compareAtPrice && compareAtPrice > price;
  const [main, sub] = sizes[size];
  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span className={cn('font-bold tracking-tight', main, onSale ? 'text-sale' : 'text-slate-900')}>
        <span className="sr-only">{onSale ? 'Sale price' : 'Price'}: </span>
        {formatPrice(price)}
      </span>
      {onSale && (
        <span className={cn('text-slate-400 line-through', sub)}>
          <span className="sr-only">Original price: </span>
          {formatPrice(compareAtPrice)}
        </span>
      )}
      {onSale && showSavings && (
        <span className="text-sm font-semibold text-emerald-600">You save {formatPrice(compareAtPrice - price)}</span>
      )}
    </div>
  );
}
