import { Heart, ShoppingBag, Eye } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import type { ProductSummary } from '@shop/shared';
import { Badge, Price, Rating, Skeleton } from '@/components/ui';
import { useCartActions } from '@/features/cart/hooks';
import { useToggleWishlist } from '@/features/wishlist/hooks';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';

const FALLBACK = '/images/banners/no-results.svg';

export function ProductImage({ src, alt, className, eager }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const onError = (e: SyntheticEvent<HTMLImageElement>) => {
    if (!e.currentTarget.src.endsWith(FALLBACK)) e.currentTarget.src = FALLBACK;
  };
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={onError}
      className={cn('transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0', className)}
    />
  );
}

export function ProductCard({ product, className, eager }: { product: ProductSummary; className?: string; eager?: boolean }) {
  const { toggle, isSaved } = useToggleWishlist();
  const { add, isAdding } = useCartActions();
  const navigate = useNavigate();
  const saved = isSaved(product.id);
  const outOfStock = product.stock <= 0;
  const href = `/product/${product.slug}`;

  const onAdd = () => {
    if (product.hasVariants) navigate(href);
    else void add({ product, quantity: 1 }).catch(() => undefined);
  };

  return (
    <article className={cn('group relative flex flex-col', className)}>
      <div className="relative aspect-square overflow-hidden rounded-card bg-slate-50 ring-1 ring-slate-100">
        <Link to={href} aria-label={product.name} className="block size-full">
          <ProductImage
            src={product.image}
            alt={product.name}
            eager={eager}
            className={cn(
              'size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105',
              product.hoverImage && 'group-hover:opacity-0',
            )}
          />
          {product.hoverImage && (
            <img
              src={product.hoverImage}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {product.discountPercent > 0 && <Badge tone="sale">−{product.discountPercent}%</Badge>}
          {product.isNew && <Badge tone="dark">{t('New')}</Badge>}
          {outOfStock && <Badge className="bg-white/90 text-slate-700 ring-1 ring-slate-200">{t('Sold out')}</Badge>}
        </div>

        <button
          onClick={() => toggle(product)}
          aria-pressed={saved}
          aria-label={saved ? t('Remove {name} from wishlist', { name: product.name }) : t('Save {name} to wishlist', { name: product.name })}
          className={cn(
            'absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-white/90 shadow-sm ring-1 ring-slate-200/70 backdrop-blur transition-all hover:scale-110',
            saved ? 'text-rose-500' : 'text-slate-600 hover:text-rose-500',
          )}
        >
          <Heart className={cn('size-4.5', saved && 'fill-current')} />
        </button>

        <div className="absolute inset-x-3 bottom-3 flex translate-y-2 gap-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 max-lg:hidden">
          <button
            onClick={onAdd}
            disabled={outOfStock || isAdding}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900/95 text-sm font-semibold text-white shadow-lg backdrop-blur transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            <ShoppingBag className="size-4" />
            {outOfStock ? t('Sold out') : product.hasVariants ? t('Choose options') : t('Add to cart')}
          </button>
          <Link
            to={href}
            className="flex size-10 items-center justify-center rounded-xl bg-white/95 text-slate-700 shadow-lg ring-1 ring-slate-200 hover:text-slate-900"
            aria-label={t('View {name}', { name: product.name })}
          >
            <Eye className="size-4" />
          </Link>
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-3.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{product.brand.name}</p>
        <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-slate-900">
          <Link to={href} className="hover:text-brand-700">
            {product.name}
          </Link>
        </h3>
        {product.reviewCount > 0 && <Rating value={product.ratingAvg} count={product.reviewCount} className="mt-1.5" />}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <Price price={product.price} compareAtPrice={product.compareAtPrice} />
          <button
            onClick={onAdd}
            disabled={outOfStock || isAdding}
            className="flex size-9 items-center justify-center rounded-full bg-slate-900 text-white disabled:bg-slate-300 lg:hidden"
            aria-label={product.hasVariants ? t('Choose options for {name}', { name: product.name }) : t('Add {name} to cart', { name: product.name })}
          >
            <ShoppingBag className="size-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="aspect-square rounded-card" />
      <Skeleton className="mt-4 h-3 w-1/3" />
      <Skeleton className="mt-2 h-4 w-4/5" />
      <Skeleton className="mt-2 h-3 w-1/2" />
      <Skeleton className="mt-3 h-5 w-1/4" />
    </div>
  );
}

export function ProductGrid({ products, loading, skeletonCount = 8, className }: { products?: ProductSummary[]; loading?: boolean; skeletonCount?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4', className)}>
      {loading
        ? Array.from({ length: skeletonCount }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 4} />)}
    </div>
  );
}
