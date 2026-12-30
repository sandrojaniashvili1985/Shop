import { ChevronDown, Search, Star } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Category, ProductFacets } from '@shop/shared';
import { Checkbox, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useCategories } from './hooks';
import { PriceFilter } from './PriceFilter';
import type { ListingMode, ProductFiltersApi } from './useProductFilters';

/* ------------------------------ Section shell ------------------------------ */

export function FilterSection({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="border-b border-slate-200 py-5 first:pt-0 last:border-b-0">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-900"
        >
          {title}
          <ChevronDown className={cn('size-4 text-slate-400 transition-transform duration-200', open && 'rotate-180')} />
        </button>
      </h3>
      <div id={id} hidden={!open} className="mt-4">
        {children}
      </div>
    </section>
  );
}

const Count = ({ value }: { value?: number }) =>
  value === undefined ? null : <span className="ml-auto text-xs tabular-nums text-slate-400">{formatNumber(value)}</span>;

/* ------------------------------ Category tree ------------------------------ */

function containsSlug(category: Category, slug: string): boolean {
  return category.slug === slug || category.children.some((c) => containsSlug(c, slug));
}

function CategoryNode({ category, current, buildLink, depth }: { category: Category; current?: string; buildLink: (slug: string) => string; depth: number }) {
  const hasChildren = category.children.length > 0;
  const isCurrent = category.slug === current;
  const [open, setOpen] = useState(() => !!current && containsSlug(category, current));
  return (
    <li>
      <div className="flex items-center gap-1">
        <Link
          to={buildLink(category.slug)}
          aria-current={isCurrent ? 'page' : undefined}
          className={cn(
            'flex flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
            isCurrent ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
          )}
        >
          <span className="truncate">{category.name}</span>
          <Count value={category.productCount} />
        </Link>
        {hasChildren && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? t('Collapse {name}', { name: category.name }) : t('Expand {name}', { name: category.name })}
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
          </button>
        )}
      </div>
      {hasChildren && open && (
        <ul className={cn('mt-0.5 space-y-0.5 border-l border-slate-200', depth === 0 ? 'ml-3 pl-2' : 'ml-2 pl-2')}>
          {category.children.map((child) => (
            <CategoryNode key={child.id} category={child} current={current} buildLink={buildLink} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function CategoryTree({ current, buildLink }: { current?: string; buildLink: (slug: string) => string }) {
  const { data, isPending, isError } = useCategories();
  if (isPending) {
    return (
      <div className="space-y-2.5" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-3/4" />
        ))}
      </div>
    );
  }
  if (isError || !data) return <p className="text-sm text-slate-500">{t('Categories are unavailable right now.')}</p>;
  return (
    <ul className="space-y-0.5">
      <li>
        <Link
          to="/shop"
          className={cn(
            'flex rounded-lg px-2.5 py-1.5 text-sm transition-colors',
            !current ? 'font-semibold text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
          )}
        >
          {t('All products')}
        </Link>
      </li>
      {data.map((c) => (
        <CategoryNode key={`${c.id}-${current ?? ''}`} category={c} current={current} buildLink={buildLink} depth={0} />
      ))}
    </ul>
  );
}

/* --------------------------------- Brands --------------------------------- */

const BRAND_SEARCH_THRESHOLD = 8;

export function BrandFilter({ brands, selected, onToggle }: { brands: ProductFacets['brands']; selected: string[]; onToggle: (slug: string) => void }) {
  const [term, setTerm] = useState('');
  const visible = useMemo(() => {
    const t = term.trim().toLowerCase();
    return t ? brands.filter((b) => b.name.toLowerCase().includes(t)) : brands;
  }, [brands, term]);

  if (!brands.length) return <p className="text-sm text-slate-500">{t('No brands match these filters.')}</p>;

  return (
    <div>
      {brands.length > BRAND_SEARCH_THRESHOLD && (
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t('Search brands')}
            aria-label={t('Search brands')}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>
      )}
      <ul className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
        {visible.map((b) => (
          <li key={b.id} className="flex items-center gap-2">
            <Checkbox
              label={b.name}
              checked={selected.includes(b.slug)}
              onChange={() => onToggle(b.slug)}
              disabled={b.count === 0 && !selected.includes(b.slug)}
              className="min-w-0 flex-1"
            />
            <Count value={b.count} />
          </li>
        ))}
        {!visible.length && <li className="text-sm text-slate-500">{t('No brands found for “{term}”.', { term })}</li>}
      </ul>
    </div>
  );
}

/* --------------------------------- Rating --------------------------------- */

export function RatingFilter({ value, counts, onChange }: { value?: number; counts?: ProductFacets['ratingCounts']; onChange: (v?: number) => void }) {
  return (
    <ul className="space-y-1" role="radiogroup" aria-label={t('Minimum rating')}>
      {([4, 3, 2, 1] as const).map((r) => {
        const active = value === r;
        const count = counts?.[r];
        return (
          <li key={r}>
            <button
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(active ? undefined : r)}
              disabled={count === 0 && !active}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors disabled:opacity-40',
                active ? 'bg-amber-50 font-semibold text-slate-900 ring-1 ring-amber-200' : 'text-slate-600 hover:bg-slate-50',
              )}
            >
              <span className="flex" aria-hidden>
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className={cn('size-3.5', i <= r ? 'text-amber-400' : 'text-slate-200')} fill="currentColor" strokeWidth={0} />
                ))}
              </span>
              <span>{t('{r}★ & up', { r })}</span>
              <Count value={count} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------- Toggle switch ------------------------------- */

export function ToggleRow({ label, checked, onChange, count }: { label: string; checked: boolean; onChange: (v: boolean) => void; count?: number }) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-brand-600' : 'bg-slate-300',
        )}
      >
        <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5.5' : 'translate-x-0.5')} />
      </button>
      <label htmlFor={id} className="cursor-pointer text-sm text-slate-700">
        {label}
      </label>
      <Count value={count} />
    </div>
  );
}

/* ------------------------------- Whole panel ------------------------------- */

interface FilterPanelProps {
  mode: ListingMode;
  api: ProductFiltersApi;
  facets?: ProductFacets;
}

export function FilterPanel({ mode, api, facets }: FilterPanelProps) {
  const { filters, setFilter, setFilters, toggleBrand, categorySlug, searchParams } = api;

  const buildLink = (slug: string) => {
    const params = new URLSearchParams(searchParams);
    params.delete('page');
    if (mode === 'deals') params.set('onSale', 'true');
    if (mode === 'new') params.set('sort', params.get('sort') ?? 'newest');
    const qs = params.toString();
    return `/category/${slug}${qs ? `?${qs}` : ''}`;
  };

  return (
    <div>
      <FilterSection title={t('Category')}>
        <CategoryTree current={categorySlug} buildLink={buildLink} />
      </FilterSection>

      <FilterSection title={t('Price')}>
        <PriceFilter
          key={`${filters.minPrice ?? ''}-${filters.maxPrice ?? ''}`}
          min={filters.minPrice}
          max={filters.maxPrice}
          range={facets?.priceRange}
          onApply={(minPrice, maxPrice) => setFilters({ minPrice, maxPrice })}
        />
      </FilterSection>

      <FilterSection title={t('Brands')}>
        {facets ? (
          <BrandFilter brands={facets.brands} selected={filters.brands} onToggle={toggleBrand} />
        ) : (
          <div className="space-y-2.5" aria-hidden>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-5 w-2/3" />
            ))}
          </div>
        )}
      </FilterSection>

      <FilterSection title={t('Customer rating')}>
        <RatingFilter value={filters.rating} counts={facets?.ratingCounts} onChange={(v) => setFilter('rating', v)} />
      </FilterSection>

      <FilterSection title={t('Availability')}>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Checkbox
              label={t('In stock only')}
              checked={filters.inStock}
              onChange={(e) => setFilter('inStock', e.target.checked)}
              className="flex-1"
            />
            <Count value={facets?.inStockCount} />
          </div>
          {mode !== 'deals' && (
            <ToggleRow label={t('On sale')} checked={filters.onSale} onChange={(v) => setFilter('onSale', v)} count={facets?.onSaleCount} />
          )}
        </div>
      </FilterSection>
    </div>
  );
}
