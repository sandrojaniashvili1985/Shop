import { AlertCircle, Heart, ShoppingBag, Zap } from 'lucide-react';
import type { Ref } from 'react';
import { Link } from 'react-router';
import { roundMoney, type ProductDetail } from '@shop/shared';
import { Badge, Button, Price, QuantitySelector, Rating } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatNumber, formatPrice, pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { DeliveryInfo } from './DeliveryInfo';
import { InstallmentButton } from './InstallmentButton';
import type { ProductPurchase } from './useProductPurchase';
import { VariantPicker } from './VariantPicker';

export function StockStatus({ status, stock }: { status: 'in' | 'low' | 'out'; stock: number }) {
  const dot = { in: 'bg-emerald-500', low: 'bg-amber-500', out: 'bg-rose-500' }[status];
  const text = { in: 'text-emerald-700', low: 'text-amber-700', out: 'text-rose-700' }[status];
  return (
    <p className={cn('flex items-center gap-2 text-sm font-semibold', text)} aria-live="polite">
      <span className="relative flex size-2.5">
        {status !== 'out' && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-50', dot)} />}
        <span className={cn('relative inline-flex size-2.5 rounded-full', dot)} />
      </span>
      {status === 'in' ? t('In stock') : status === 'low' ? t('Only {stock} left — order soon', { stock }) : t('Out of stock')}
    </p>
  );
}

interface PurchasePanelProps {
  product: ProductDetail;
  purchase: ProductPurchase;
  onReviewsClick: () => void;
  actionsRef?: Ref<HTMLDivElement>;
}

export function PurchasePanel({ product, purchase, onReviewsClick, actionsRef }: PurchasePanelProps) {
  const { selection, quantity, setQuantity, outOfStock, selectionError } = purchase;
  const onSale = !!product.compareAtPrice && product.compareAtPrice > product.price;

  return (
    <div>
      <Link to={`/shop?brands=${product.brand.slug}`} className="text-sm font-semibold uppercase tracking-wider text-brand-600 hover:text-brand-700">
        {product.brand.name}
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{product.name}</h1>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {product.reviewCount > 0 ? (
          <a
            href="#reviews"
            onClick={(e) => {
              e.preventDefault();
              onReviewsClick();
            }}
            className="group flex items-center gap-2"
          >
            <Rating value={product.ratingAvg} size="md" showValue />
            <span className="text-sm text-slate-500 underline-offset-4 group-hover:text-slate-900 group-hover:underline">
              {pluralize(product.reviewCount, 'review')}
            </span>
          </a>
        ) : (
          <a
            href="#reviews"
            onClick={(e) => {
              e.preventDefault();
              onReviewsClick();
            }}
            className="text-sm text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            {t('No reviews yet — be the first')}
          </a>
        )}
        {product.soldCount > 0 && <span className="text-sm text-slate-500">{t('· {soldCount} sold', { soldCount: formatNumber(product.soldCount) })}</span>}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Price price={product.price} compareAtPrice={product.compareAtPrice} size="xl" />
        {onSale && <Badge tone="sale">−{product.discountPercent}%</Badge>}
      </div>
      {onSale && (
        <p className="mt-1 text-sm font-semibold text-emerald-600">{t('You save {price}', { price: formatPrice(product.compareAtPrice! - product.price) })}</p>
      )}

      <div className="mt-4">
        <StockStatus status={selection.stockStatus} stock={selection.stock} />
      </div>

      {product.shortDescription && <p className="mt-5 leading-relaxed text-slate-600">{product.shortDescription}</p>}

      <div className="mt-8 space-y-8 border-t border-slate-200 pt-8" id="purchase-options">
        <VariantPicker selection={selection} invalid={!!selectionError} />

        <div ref={actionsRef} className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <QuantitySelector value={quantity} onChange={setQuantity} max={selection.maxQuantity} disabled={outOfStock} />
            <Button
              size="lg"
              className="h-11 min-w-0 flex-1"
              leftIcon={<ShoppingBag className="size-5" />}
              onClick={() => void purchase.addToCart()}
              loading={purchase.isAdding}
              disabled={outOfStock || (purchase.busy && !purchase.isAdding)}
            >
              {outOfStock ? t('Out of stock') : t('Add to cart')}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={purchase.toggleWishlist}
              aria-pressed={purchase.isSaved}
              aria-label={purchase.isSaved ? t('Remove from wishlist') : t('Add to wishlist')}
              className={cn(purchase.isSaved && 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100')}
            >
              <Heart className={cn('size-5', purchase.isSaved && 'fill-current')} />
            </Button>
          </div>
          <Button
            variant="dark"
            size="lg"
            fullWidth
            className="h-11"
            leftIcon={<Zap className="size-4.5" />}
            onClick={() => void purchase.buyNow()}
            loading={purchase.isBuying}
            disabled={outOfStock || (purchase.busy && !purchase.isBuying)}
          >
            {t('Buy now')}
          </Button>
          <InstallmentButton amount={roundMoney(product.price * quantity)} disabled={outOfStock || purchase.busy} onChosen={() => void purchase.buyNow()} />
          {selectionError && (
            <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-rose-600">
              <AlertCircle className="size-4" /> {selectionError}
            </p>
          )}
        </div>
      </div>

      <div className="mt-8">
        <DeliveryInfo price={product.price} />
      </div>
    </div>
  );
}
