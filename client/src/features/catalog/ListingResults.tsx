import { ArrowDown } from 'lucide-react';
import { forwardRef, useEffect, useRef } from 'react';
import { Button, ButtonLink, EmptyState, ErrorState, Pagination, Spinner } from '@/components/ui';
import { ProductGrid } from '@/components/product/ProductCard';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import type { ListingData, ListingViewMode } from './useListingData';

interface ListingResultsProps {
  data: ListingData;
  viewMode: ListingViewMode;
  limit: number;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
  hasFilters: boolean;
}

function LoadMoreFooter({ data }: { data: ListingData }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, products, total } = data;
  const fetchRef = useRef(fetchNextPage);
  fetchRef.current = fetchNextPage;

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage || isFetchingNextPage || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && fetchRef.current(), { rootMargin: '400px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage]);

  const pct = total ? Math.min(100, (products.length / total) * 100) : 0;
  return (
    <div className="mx-auto mt-14 flex max-w-xs flex-col items-center text-center">
      <div ref={sentinel} aria-hidden />
      <p className="text-sm text-slate-600" aria-live="polite">
        {tx('Showing {strong} of {total} products', { strong: <strong className="text-slate-900">{formatNumber(products.length)}</strong>, total: formatNumber(total) })}
      </p>
      <div
        className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={products.length}
        aria-label={t('Products loaded')}
      >
        <div className="h-full rounded-full bg-slate-900 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      {hasNextPage && (
        <Button
          variant="outline"
          className="mt-6 min-w-44"
          onClick={fetchNextPage}
          loading={isFetchingNextPage}
          rightIcon={<ArrowDown className="size-4" />}
        >
          {isFetchingNextPage ? t('Loading…') : t('Load more')}
        </Button>
      )}
    </div>
  );
}

export const ListingResults = forwardRef<HTMLDivElement, ListingResultsProps>(function ListingResults(
  { data, viewMode, limit, onPageChange, onClearFilters, hasFilters },
  ref,
) {
  if (data.isError) {
    return <ErrorState className="mt-6" title={t('We couldn’t load products')} onRetry={data.refetch} />;
  }

  if (!data.isLoading && data.products.length === 0) {
    return (
      <EmptyState
        image="/images/banners/no-results.svg"
        title={t('No products found')}
        description={hasFilters
            ? t('Try removing a filter or widening your price range — there’s plenty more to discover.')
            : t('We couldn’t find anything here yet. Explore the full catalog instead.')}
        action={
          hasFilters ? (
            <Button onClick={onClearFilters}>{t('Clear all filters')}</Button>
          ) : (
            <ButtonLink to="/shop" variant="outline">
              {t('Browse all products')}
            </ButtonLink>
          )
        }
      />
    );
  }

  return (
    <div ref={ref} className="scroll-mt-28">
      <div className="relative">
        <ProductGrid
          products={data.products}
          loading={data.isLoading}
          skeletonCount={Math.min(limit, 12)}
          className={cn('transition-opacity duration-300', data.isRefreshing && 'pointer-events-none opacity-50')}
        />
        {data.isRefreshing && (
          <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center" aria-live="polite">
            <span className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium text-slate-700 shadow-pop ring-1 ring-slate-200">
              <Spinner className="size-4 text-brand-600" /> {t('Updating results…')}
            </span>
          </div>
        )}
      </div>

      {!data.isLoading &&
        (viewMode === 'pagination' ? (
          <Pagination className="mt-14" page={data.page} pages={data.pages} onChange={onPageChange} />
        ) : (
          <LoadMoreFooter data={data} />
        ))}
    </div>
  );
});
