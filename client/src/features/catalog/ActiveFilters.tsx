import { X } from 'lucide-react';
import type { ProductFacets } from '@shop/shared';
import { useBrands } from './hooks';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { ListingMode, ProductFiltersApi } from './useProductFilters';

interface Chip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFilters({ mode, api, facets }: { mode: ListingMode; api: ProductFiltersApi; facets?: ProductFacets }) {
  const { filters, setFilter, setFilters, toggleBrand, clearAll } = api;
  const { data: allBrands } = useBrands();

  const brandName = (slug: string) =>
    facets?.brands.find((b) => b.slug === slug)?.name ?? allBrands?.find((b) => b.slug === slug)?.name ?? slug;

  const chips: Chip[] = [];
  if (filters.q && mode !== 'search') chips.push({ key: 'q', label: `“${filters.q}”`, onRemove: () => setFilter('q', undefined) });
  for (const slug of filters.brands) chips.push({ key: `b-${slug}`, label: brandName(slug), onRemove: () => toggleBrand(slug) });
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const label =
      filters.minPrice !== undefined && filters.maxPrice !== undefined
        ? `${formatPrice(filters.minPrice)} – ${formatPrice(filters.maxPrice)}`
        : filters.minPrice !== undefined
          ? t('From {minPrice}', { minPrice: formatPrice(filters.minPrice) })
          : t('Up to {maxPrice}', { maxPrice: formatPrice(filters.maxPrice!) });
    chips.push({ key: 'price', label, onRemove: () => setFilters({ minPrice: undefined, maxPrice: undefined }) });
  }
  if (filters.rating) chips.push({ key: 'rating', label: t('{rating}★ & up', { rating: filters.rating }), onRemove: () => setFilter('rating', undefined) });
  if (filters.inStock) chips.push({ key: 'stock', label: t('In stock'), onRemove: () => setFilter('inStock', false) });
  if (filters.onSale && mode !== 'deals') chips.push({ key: 'sale', label: t('On sale'), onRemove: () => setFilter('onSale', false) });

  if (!chips.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={t('Active filters')}>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="group inline-flex animate-scale-in items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-2 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
          aria-label={t('Remove filter: {label}', { label: chip.label })}
        >
          {chip.label}
          <X className="size-3.5 text-slate-400 group-hover:text-slate-700" />
        </button>
      ))}
      <button type="button" onClick={clearAll} className="ml-1 text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline">
        {t('Clear all')}
      </button>
    </div>
  );
}
