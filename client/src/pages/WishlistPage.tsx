import { Cloud, Heart, ShoppingBag } from 'lucide-react';
import { ProductGrid } from '@/components/product/ProductCard';
import { Breadcrumbs, Button, ButtonLink, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useWishlist } from '@/features/wishlist/hooks';
import { isQuickAddable, useAddAllToCart } from '@/features/wishlist/useAddAllToCart';
import { useDocumentTitle } from '@/hooks';
import { pluralize } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';

export default function WishlistPage() {
  useDocumentTitle('Wishlist');
  const { products, isLoading, isError, refetch } = useWishlist();
  const authStatus = useAuthStore((s) => s.status);
  const addAll = useAddAllToCart();
  const addable = products.filter(isQuickAddable);

  return (
    <div className="container-page py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Wishlist
            {isLoading ? (
              <Skeleton className="h-7 w-16 rounded-full" />
            ) : (
              products.length > 0 && (
                <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-600">{pluralize(products.length, 'item')}</span>
              )
            )}
          </h1>
          <p className="mt-2 text-slate-500">Everything you’ve saved for later, all in one place.</p>
        </div>
        {addable.length > 0 && (
          <Button
            leftIcon={<ShoppingBag className="size-4" />}
            loading={addAll.isPending}
            onClick={() => addAll.mutate(addable)}
          >
            Add all in-stock items to cart ({addable.length})
          </Button>
        )}
      </div>

      {authStatus === 'guest' && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-3 text-sm text-brand-900">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 ring-1 ring-brand-100">
              <Cloud className="size-4.5" aria-hidden />
            </span>
            Sign in to sync your wishlist across devices.
          </p>
          <div className="flex gap-2">
            <ButtonLink to="/login" state={{ from: '/wishlist' }} size="sm">
              Sign in
            </ButtonLink>
            <ButtonLink to="/register" state={{ from: '/wishlist' }} size="sm" variant="outline">
              Create account
            </ButtonLink>
          </div>
        </div>
      )}

      <div className="mt-10">
        {isError ? (
          <ErrorState title="We couldn’t load your wishlist" onRetry={refetch} />
        ) : isLoading ? (
          <ProductGrid loading skeletonCount={8} />
        ) : products.length === 0 ? (
          <EmptyState
            className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/50"
            image="/images/banners/empty-wishlist.svg"
            title="Your wishlist is empty"
            description={
              <>
                Tap the <Heart className="inline size-4 align-text-bottom text-rose-500" aria-label="heart" /> on any product to save it
                here for later.
              </>
            }
            action={
              <ButtonLink to="/shop" size="lg">
                Discover products
              </ButtonLink>
            }
          />
        ) : (
          <>
            <ProductGrid products={products} />
            {products.length > addable.length && (
              <p className="mt-10 text-center text-sm text-slate-500">
                Items with options (size, colour) or that are sold out need to be added from their product page.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
