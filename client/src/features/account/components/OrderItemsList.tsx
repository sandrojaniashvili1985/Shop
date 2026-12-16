import { Link } from 'react-router';
import type { OrderItem } from '@shop/shared';
import { ProductImage } from '@/components/product/ProductCard';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';

export function OrderItemsList({ items, className, compact }: { items: OrderItem[]; className?: string; compact?: boolean }) {
  return (
    <ul className={cn('divide-y divide-slate-100', className)}>
      {items.map((item) => {
        const name = item.productId ? (
          <Link to={`/product/${item.productSlug}`} className="hover:text-brand-700">
            {item.name}
          </Link>
        ) : (
          item.name
        );
        return (
          <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
            <div className={cn('relative shrink-0 overflow-hidden rounded-xl bg-slate-50 ring-1 ring-slate-100', compact ? 'size-14' : 'size-18 sm:size-20')}>
              <ProductImage src={item.image} alt={item.name} className="size-full object-cover" />
              {compact && (
                <span className="absolute right-0 top-0 flex size-5 items-center justify-center rounded-bl-lg bg-slate-900 text-[10px] font-bold text-white">
                  {item.quantity}
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
              <div className="min-w-0">
                <p className={cn('line-clamp-2 font-medium text-slate-900', compact ? 'text-sm' : 'text-sm sm:text-base')}>{name}</p>
                {item.variantLabel && <p className="mt-0.5 text-xs text-slate-500">{item.variantLabel}</p>}
                {!compact && (
                  <p className="mt-1 text-sm text-slate-500">
                    {item.quantity} × {formatPrice(item.unitPrice)}
                  </p>
                )}
              </div>
              <p className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">{formatPrice(item.lineTotal)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
