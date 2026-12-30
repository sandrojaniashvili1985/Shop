import { ArrowLeft, ArrowRight, Lock, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { computeOrderTotals } from '@shop/shared';
import { Breadcrumbs, Button, ButtonLink, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { FreeShippingProgress } from '@/components/layout/CartDrawer';
import { TotalsTable } from '@/features/account/components';
import { CartLineItem, CartLineSkeleton } from '@/features/cart/components/CartLineItem';
import { lineStock } from '@/features/cart/lineStock';
import { CouponForm } from '@/features/cart/components/CouponForm';
import { TrustBadges } from '@/features/cart/components/TrustBadges';
import { useCart, useCartActions } from '@/features/cart/hooks';
import { useCoupon } from '@/features/cart/useCoupon';
import { useToggleWishlist } from '@/features/wishlist/hooks';
import { useDocumentTitle } from '@/hooks';
import { pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';
import type { CartLine } from '@shop/shared';

export default function CartPage() {
  useDocumentTitle(t('Your cart'));
  const { lines, count, subtotal, isLoading, isError, refetch } = useCart();
  const { updateQuantity, remove, clear } = useCartActions();
  const wishlist = useToggleWishlist();
  const coupon = useCoupon(subtotal);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const totals = computeOrderTotals({ subtotal, discount: coupon.discount, deliveryMethod: 'standard' });
  const hasUnavailable = lines.some((l) => lineStock(l) <= 0);

  const moveToWishlist = (line: CartLine) => {
    if (wishlist.isSaved(line.productId)) toast.info(t('Already in your wishlist'), { description: line.product.name });
    else wishlist.toggle(line.product);
    remove(line.id);
  };

  const onClear = async () => {
    setClearing(true);
    try {
      await clear();
      coupon.remove();
      toast.info(t('Your cart has been cleared'));
      setConfirmClear(false);
    } catch {
      toast.error(t('Could not clear your cart. Please try again.'));
    } finally {
      setClearing(false);
    }
  };

  const header = (
    <div className="mb-8 sm:mb-10">
      <Breadcrumbs items={[{ label: t('Home'), to: '/' }, { label: t('Cart') }]} />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {t('Shopping cart')}
          {count > 0 && <span className="ml-3 align-middle text-base font-medium text-slate-500">{pluralize(count, 'item')}</span>}
        </h1>
        {lines.length > 0 && (
          <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" />} onClick={() => setConfirmClear(true)}>
            {t('Clear cart')}
          </Button>
        )}
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="container-page py-8 sm:py-12">
        {header}
        <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 p-6">
            {[0, 1, 2].map((i) => (
              <CartLineSkeleton key={i} />
            ))}
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container-page py-8 sm:py-12">
        {header}
        <ErrorState title={t('We couldn’t load your cart')} onRetry={refetch} />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="container-page py-8 sm:py-12">
        {header}
        <EmptyState
          className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/50"
          image="/images/banners/empty-cart.svg"
          title={t('Your cart is empty')}
          description={t('Looks like you haven’t added anything yet. Explore our latest arrivals and best sellers to find something you’ll love.')}
          action={
            <>
              <ButtonLink to="/shop" size="lg">
                <ShoppingBag className="size-4" /> {t('Continue shopping')}
              </ButtonLink>
              <ButtonLink to="/wishlist" size="lg" variant="outline">
                {t('View wishlist')}
              </ButtonLink>
            </>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-12">
      {header}
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px] xl:gap-12">
        <section aria-labelledby="cart-items-heading" className="space-y-6">
          <h2 id="cart-items-heading" className="sr-only">
            {t('Items in your cart')}
          </h2>
          <FreeShippingProgress subtotal={subtotal} />
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            {lines.map((line) => (
              <CartLineItem
                key={line.id}
                line={line}
                onQuantityChange={(quantity) => updateQuantity({ lineId: line.id, quantity })}
                onRemove={() => remove(line.id)}
                onMoveToWishlist={() => moveToWishlist(line)}
              />
            ))}
          </ul>
          <ButtonLink to="/shop" variant="link" className="gap-1.5">
            <ArrowLeft className="size-4" /> {t('Continue shopping')}
          </ButtonLink>
          <TrustBadges />
        </section>

        <aside aria-labelledby="summary-heading" className="lg:sticky lg:top-24">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 id="summary-heading" className="text-lg font-semibold text-slate-900">
              {t('Order summary')}
            </h2>
            <CouponForm state={coupon} className="mt-5" />
            <TotalsTable totals={totals} couponCode={coupon.coupon?.code} estimated className="mt-6" />
            {hasUnavailable && (
              <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {t('Some items are out of stock. Remove them to continue to checkout.')}
              </p>
            )}
            {hasUnavailable ? (
              <Button size="lg" fullWidth className="mt-6" disabled>
                <Lock className="size-4" /> {t('Checkout')}
              </Button>
            ) : (
              <ButtonLink to="/checkout" size="lg" fullWidth className="mt-6">
                <Lock className="size-4" /> {t('Checkout')} <ArrowRight className="size-4" />
              </ButtonLink>
            )}
            <p className="mt-4 text-center text-xs text-slate-500">{t('Shipping & taxes are finalised at checkout.')}</p>
            <TrustBadges compact className="mt-4 border-t border-slate-100 pt-4" />
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={onClear}
        loading={clearing}
        title={t('Clear your cart?')}
        message={t('This will remove all {count} from your cart. This can’t be undone.', { count: pluralize(count, 'item') })}
        confirmLabel={t('Clear cart')}
      />
    </div>
  );
}
