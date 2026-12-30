import { AlertTriangle, Heart, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { LOW_STOCK_THRESHOLD, MAX_CART_QUANTITY, type CartLine } from '@shop/shared';
import { ProductImage } from '@/components/product/ProductCard';
import { Price, QuantitySelector, Skeleton } from '@/components/ui';
import { formatPrice, variantLabel } from '@/lib/format';
import { t } from '@/lib/i18n';
import { lineStock } from '../lineStock';

interface CartLineItemProps {
  line: CartLine;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  onMoveToWishlist: () => void;
  disabled?: boolean;
}

export function CartLineItem({ line, onQuantityChange, onRemove, onMoveToWishlist, disabled }: CartLineItemProps) {
  const { product } = line;
  const stock = lineStock(line);
  const max = Math.min(MAX_CART_QUANTITY, Math.max(1, stock));
  const label = variantLabel(line.variant);
  const href = `/product/${product.slug}`;
  const outOfStock = stock <= 0;

  return (
    <li className="flex gap-4 py-6 first:pt-0 last:pb-0 sm:gap-6">
      <Link to={href} className="shrink-0 overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-100" tabIndex={-1} aria-hidden>
        <ProductImage src={product.image} alt="" className="size-24 object-cover transition-transform duration-500 hover:scale-105 sm:size-32" />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{product.brand.name}</p>
            <h3 className="mt-1 text-sm font-semibold leading-snug text-slate-900 sm:text-base">
              <Link to={href} className="hover:text-brand-700">
                {product.name}
              </Link>
            </h3>
            {label && <p className="mt-1 text-sm text-slate-500">{label}</p>}
            <Price price={product.price} compareAtPrice={product.compareAtPrice} size="sm" className="mt-2" />
          </div>
          <p className="hidden shrink-0 text-right text-base font-bold text-slate-900 tabular-nums sm:block">
            <span className="sr-only">{t('Line total:')} </span>
            {formatPrice(product.price * line.quantity)}
          </p>
        </div>

        {outOfStock ? (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-rose-600">
            <AlertTriangle className="size-3.5" aria-hidden /> {t('This item is out of stock — remove it to continue')}
          </p>
        ) : (
          stock <= LOW_STOCK_THRESHOLD && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-amber-600">
              <AlertTriangle className="size-3.5" aria-hidden /> {t('Only {stock} left in stock — order soon', { stock })}
            </p>
          )
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
          <QuantitySelector size="sm" value={line.quantity} max={max} disabled={disabled || outOfStock} onChange={onQuantityChange} />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onMoveToWishlist}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Heart className="size-4" aria-hidden /> <span className="hidden sm:inline">{t('Move to wishlist')}</span>
              <span className="sr-only sm:hidden">{t('Move {name} to wishlist', { name: product.name })}</span>
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
              aria-label={t('Remove {name} from cart', { name: product.name })}
            >
              <Trash2 className="size-4" aria-hidden /> <span className="hidden sm:inline">{t('Remove')}</span>
            </button>
          </div>
        </div>
        <p className="mt-3 text-sm font-bold text-slate-900 sm:hidden">{t('Total: {quantity}', { quantity: formatPrice(product.price * line.quantity) })}</p>
      </div>
    </li>
  );
}

export function CartLineSkeleton() {
  return (
    <div className="flex gap-4 py-6 sm:gap-6" aria-hidden>
      <Skeleton className="size-24 rounded-2xl sm:size-32" />
      <div className="flex-1 space-y-2.5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-6 h-8 w-28" />
      </div>
    </div>
  );
}
