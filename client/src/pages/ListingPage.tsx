import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import type { Category } from '@shop/shared';
import { getErrorStatus } from '@/api/client';
import { Button, ButtonLink, Drawer, EmptyState, Skeleton } from '@/components/ui';
import { ActiveFilters } from '@/features/catalog/ActiveFilters';
import { FilterPanel } from '@/features/catalog/FilterPanel';
import { useCategories, useCategory } from '@/features/catalog/hooks';
import { ListingHeader, SubcategoryChips } from '@/features/catalog/ListingHeader';
import { ListingResults } from '@/features/catalog/ListingResults';
import { ListingToolbar } from '@/features/catalog/ListingToolbar';
import { useListingData, useListingViewMode, type ListingViewMode } from '@/features/catalog/useListingData';
import { useProductFilters, type ListingMode } from '@/features/catalog/useProductFilters';
import { useDocumentTitle, useMediaQuery } from '@/hooks';
import { formatNumber, pluralize } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

function findParent(tree: Category[] | undefined, slug: string, parent?: Category): Category | undefined {
  for (const c of tree ?? []) {
    if (c.slug === slug) return parent;
    const found = findParent(c.children, slug, c);
    if (found) return found;
  }
  return undefined;
}

const MODE_TITLES: Record<ListingMode, string> = {
  shop: t('Shop'),
  category: t('Category'),
  deals: t('Deals'),
  new: t('New Arrivals'),
  search: t('Search'),
};

export default function ListingPage({ mode }: { mode: 'shop' | 'category' | 'deals' | 'new' | 'search' }) {
  const { slug } = useParams();
  const api = useProductFilters(mode);
  const { filters, query, baseQuery, activeCount, clearAll, setFilter } = api;
  const [viewMode, setViewMode] = useListingViewMode();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const resultsRef = useRef<HTMLDivElement>(null);

  const categoryQuery = useCategory(mode === 'category' ? slug : undefined);
  const { data: categoryTree } = useCategories();
  const category = categoryQuery.data;
  const categoryMissing = mode === 'category' && getErrorStatus(categoryQuery.error) === 404;

  const data = useListingData(query, baseQuery, viewMode, `${mode}:${slug ?? ''}`);

  const title =
    mode === 'category'
      ? category?.name
      : (mode === 'search' || mode === 'shop') && filters.q
        ? t('Results for “{q}”', { q: filters.q })
        : MODE_TITLES[mode];
  useDocumentTitle(title);

  const siblingChips = useMemo(() => {
    if (!category || category.children.length) return null;
    return findParent(categoryTree, category.slug)?.children ?? null;
  }, [category, categoryTree]);

  const outOfRange = viewMode === 'pagination' && !data.isLoading && !data.isRefreshing && data.pages > 0 && filters.page > data.pages;
  useEffect(() => {
    if (outOfRange) setFilter('page', data.pages);
  }, [outOfRange, data.pages, setFilter]);

  const changePage = (page: number) => {
    setFilter('page', page);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const changeViewMode = (next: ListingViewMode) => {
    if (next === viewMode) return;
    setViewMode(next);
    if (filters.page !== 1) setFilter('page', 1);
  };

  if (categoryMissing) {
    return (
      <div className="container-page">
        <EmptyState
          className="py-24"
          image="/images/banners/not-found.svg"
          title={t('We couldn’t find that category')}
          description={t('It may have been renamed or removed. Browse the full catalog or pick another category.')}
          action={
            <>
              <ButtonLink to="/shop">{t('Shop all products')}</ButtonLink>
              <ButtonLink to="/" variant="outline">
                {t('Back to home')}
              </ButtonLink>
            </>
          }
        />
      </div>
    );
  }

  let countLabel: ReactNode;
  if (data.isLoading) countLabel = <Skeleton className="h-4 w-48" />;
  else if (data.isError) countLabel = null;
  else if (data.total === 0) countLabel = t('No products found');
  else {
    const start = viewMode === 'pagination' ? (data.page - 1) * data.limit + 1 : 1;
    const end = viewMode === 'pagination' ? Math.min(data.page * data.limit, data.total) : data.products.length;
    countLabel = (
      <>
        {tx('Showing {strong} of {strong2} products', { strong: <strong className="font-semibold text-slate-900">
          {formatNumber(start)}–{formatNumber(end)}
        </strong>, strong2: <strong className="font-semibold text-slate-900">{formatNumber(data.total)}</strong> })}
      </>
    );
  }

  const panel = <FilterPanel mode={mode} api={api} facets={data.facets} />;

  return (
    <div>
      <ListingHeader
        mode={mode}
        q={filters.q}
        category={category}
        categoryLoading={mode === 'category' && categoryQuery.isPending}
        countLabel={countLabel}
      />

      <div className="container-page py-8 lg:py-10">
        {siblingChips && (
          <div className="-mt-4 mb-6">
            <SubcategoryChips items={siblingChips} activeSlug={category?.slug} />
          </div>
        )}

        <div className="grid gap-10 lg:grid-cols-[264px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden lg:block" aria-label={t('Product filters')}>
            <div className="scrollbar-none sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pb-6 pr-2">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">{t('Filters')}</h2>
                {activeCount > 0 && (
                  <button type="button" onClick={clearAll} className="text-xs font-semibold text-brand-600 hover:underline">
                    {t('Clear all ({activeCount})', { activeCount })}
                  </button>
                )}
              </div>
              {isDesktop && panel}
            </div>
          </aside>

          <section aria-label={t('Products')} className="min-w-0">
            <ListingToolbar api={api} viewMode={viewMode} onViewModeChange={changeViewMode} onOpenFilters={() => setDrawerOpen(true)} />
            <div className="mt-4 empty:hidden">
              <ActiveFilters mode={mode} api={api} facets={data.facets} />
            </div>
            <div className="mt-8">
              <ListingResults
                ref={resultsRef}
                data={data}
                viewMode={viewMode}
                limit={filters.limit}
                onPageChange={changePage}
                onClearFilters={clearAll}
                hasFilters={activeCount > 0}
              />
            </div>
          </section>
        </div>
      </div>

      <Drawer
        open={drawerOpen && !isDesktop}
        onClose={() => setDrawerOpen(false)}
        side="left"
        title={t('Filters')}
        footer={
          <div className="flex gap-3">
            <Button variant="outline" onClick={clearAll} disabled={activeCount === 0}>
              {t('Clear all')}
            </Button>
            <Button fullWidth onClick={() => setDrawerOpen(false)} loading={data.isLoading || data.isRefreshing}>
              {data.isLoading || data.isRefreshing ? t('Updating…') : t('Show {count}', { count: pluralize(data.total, 'result') })}
            </Button>
          </div>
        }
      >
        <div className="p-5">{panel}</div>
      </Drawer>
    </div>
  );
}
