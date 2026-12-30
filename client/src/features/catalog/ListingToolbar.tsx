import { LayoutGrid, ListPlus, SlidersHorizontal } from 'lucide-react';
import { PAGE_SIZE_OPTIONS, SORT_OPTIONS, type SortOption } from '@shop/shared';
import { Select } from '@/components/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import type { ListingViewMode } from './useListingData';
import type { ProductFiltersApi } from './useProductFilters';

interface ListingToolbarProps {
  api: ProductFiltersApi;
  viewMode: ListingViewMode;
  onViewModeChange: (mode: ListingViewMode) => void;
  onOpenFilters: () => void;
}

const sortOptions = SORT_OPTIONS.map((o) => ({ value: o.value, label: t(o.label) }));
const sizeOptions = PAGE_SIZE_OPTIONS.map((n) => ({ value: String(n), label: t('{n} per page', { n }) }));

export function ListingToolbar({ api, viewMode, onViewModeChange, onOpenFilters }: ListingToolbarProps) {
  const { filters, setFilter, activeCount } = api;
  const segment = (active: boolean) =>
    cn(
      'flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all',
      active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800',
    );

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      <button
        type="button"
        onClick={onOpenFilters}
        className="flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 lg:hidden"
      >
        <SlidersHorizontal className="size-4" />
        {t('Filters')}
        {activeCount > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">{activeCount}</span>
        )}
      </button>

      <Select
        aria-label={t('Sort products')}
        value={filters.sort}
        onChange={(e) => setFilter('sort', e.target.value as SortOption)}
        options={sortOptions}
        wrapperClassName="min-w-0 flex-1 sm:w-52 sm:flex-none"
      />

      <Select
        aria-label={t('Products per page')}
        value={String(filters.limit)}
        onChange={(e) => setFilter('limit', Number(e.target.value))}
        options={sizeOptions}
        wrapperClassName="w-36 max-sm:hidden"
      />

      <div className="ml-auto flex rounded-xl bg-slate-100 p-1" role="group" aria-label={t('Results navigation style')}>
        <button type="button" aria-pressed={viewMode === 'pagination'} onClick={() => onViewModeChange('pagination')} className={segment(viewMode === 'pagination')}>
          <LayoutGrid className="size-4" />
          <span className="max-sm:sr-only">{t('Pages')}</span>
        </button>
        <button type="button" aria-pressed={viewMode === 'loadmore'} onClick={() => onViewModeChange('loadmore')} className={segment(viewMode === 'loadmore')}>
          <ListPlus className="size-4" />
          <span className="max-sm:sr-only">{t('Load more')}</span>
        </button>
      </div>
    </div>
  );
}
