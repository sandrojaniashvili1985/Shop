import { ShoppingBag, Trash2, Truck } from 'lucide-react';
import { Link } from 'react-router';
import { FREE_SHIPPING_THRESHOLD, MAX_CART_QUANTITY } from '@shop/shared';
import { Button, ButtonLink, Drawer, EmptyState, ErrorState, QuantitySelector, Skeleton } from '@/components/ui';
import { useCart, useCartActions } from '@/features/cart/hooks';
import { formatPrice, variantLabel } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { useUiStore } from '@/stores/uiStore';

export function FreeShippingProgress({ subtotal }: { subtotal: number }) {
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const pct = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);
  return (
    <div className="rounded-xl bg-slate-50 p-3.5">
      <p className="flex items-center gap-2 text-sm text-slate-700">
        <Truck className="size-4 text-brand-600" />
        {remaining > 0 ? (
          <span>
            {tx('Add {strong} more for {strong2}', { strong: <strong>{formatPrice(remaining)}</strong>, strong2: <strong>{t('free shipping')}</strong> })}
          </span>
        ) : (
          <span className="font-semibold text-emerald-700">{t('You’ve unlocked free standard shipping!')}</span>
        )}
      </p>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-emerald-500 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CartDrawer() {
  const open = useUiStore((s) => s.cartOpen);
  const close = useUiStore((s) => s.closeCart);
  const { lines, count, subtotal, isLoading, isError, refetch } = useCart();
  const { updateQuantity, remove } = useCartActions();

  return (
    <Drawer
      open={open}
      onClose={close}
      title={
        <span className="flex items-center gap-2">
          {tx('Your cart {span}', { span: <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{count}</span> })}
        </span>
      }
      footer={
        lines.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-base">
              <span className="text-slate-600">{t('Subtotal')}</span>
              <span className="font-bold text-slate-900">{formatPrice(subtotal)}</span>
            </div>
            <p className="text-xs text-slate-500">{t('Shipping, taxes and discounts are calculated at checkout.')}</p>
            <div className="grid grid-cols-2 gap-3">
              <ButtonLink to="/cart" variant="outline" onClick={close}>
                {t('View cart')}
              </ButtonLink>
              <ButtonLink to="/checkout" onClick={close}>
                {t('Checkout')}
              </ButtonLink>
            </div>
          </div>
        )
      }
    >
      {isLoading ? (
        <div className="space-y-5 p-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-4">
              <Skeleton className="size-20 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-8 w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <ErrorState className="m-5" onRetry={refetch} />
      ) : lines.length === 0 ? (
        <EmptyState
          image="/images/banners/empty-cart.svg"
          title={t('Your cart is empty')}
          description={t('Looks like you haven’t added anything yet. Discover something you’ll love.')}
          action={
            <Button onClick={close} leftIcon={<ShoppingBag className="size-4" />}>
              {t('Continue shopping')}
            </Button>
          }
        />
      ) : (
        <div className="space-y-5 p-5">
          <FreeShippingProgress subtotal={subtotal} />
          <ul className="divide-y divide-slate-100">
            {lines.map((line) => {
              const max = Math.min(MAX_CART_QUANTITY, Math.max(1, line.variant ? line.variant.stock : line.product.stock));
              return (
                <li key={line.id} className="flex gap-4 py-4 first:pt-0">
                  <Link to={`/product/${line.product.slug}`} onClick={close} className="shrink-0">
                    <img src={line.product.image} alt={line.product.name} className="size-20 rounded-xl bg-slate-100 object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <Link to={`/product/${line.product.slug}`} onClick={close} className="line-clamp-2 text-sm font-medium text-slate-900 hover:text-brand-700">
                        {line.product.name}
                      </Link>
                      <span className="shrink-0 text-sm font-semibold text-slate-900">{formatPrice(line.product.price * line.quantity)}</span>
                    </div>
                    {variantLabel(line.variant) && <p className="mt-0.5 text-xs text-slate-500">{variantLabel(line.variant)}</p>}
                    <div className="mt-2.5 flex items-center justify-between">
                      <QuantitySelector size="sm" value={line.quantity} max={max} onChange={(q) => updateQuantity({ lineId: line.id, quantity: q })} />
                      <button onClick={() => remove(line.id)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={t('Remove {name}', { name: line.product.name })}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Drawer>
  );
}
