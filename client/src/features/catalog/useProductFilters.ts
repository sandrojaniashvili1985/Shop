import { useCallback, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router';
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
  SORT_VALUES,
  type ProductQueryInput,
  type SortOption,
} from '@shop/shared';

export type ListingMode = 'shop' | 'category' | 'deals' | 'new' | 'search';

export interface ProductFilters {
  q: string;
  brands: string[];
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  inStock: boolean;
  onSale: boolean;
  sort: SortOption;
  page: number;
  limit: number;
}

type FilterKey = keyof ProductFilters;
export type FilterPatch = Partial<{ [K in FilterKey]: ProductFilters[K] | undefined }>;

const toNumber = (raw: string | null) => {
  if (raw === null || raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

const toBool = (raw: string | null) => raw === 'true' || raw === '1';

export const defaultSortFor = (mode: ListingMode): SortOption => (mode === 'new' ? 'newest' : 'popular');

export function parseFilters(params: URLSearchParams, mode: ListingMode): ProductFilters {
  const sortRaw = params.get('sort');
  const sort = SORT_VALUES.includes(sortRaw as SortOption) ? (sortRaw as SortOption) : defaultSortFor(mode);
  const limitRaw = Number(params.get('limit'));
  const limit = (PAGE_SIZE_OPTIONS as readonly number[]).includes(limitRaw) ? limitRaw : DEFAULT_PAGE_SIZE;
  const pageRaw = Math.floor(Number(params.get('page')));
  const ratingRaw = Math.floor(Number(params.get('rating')));
  let minPrice = toNumber(params.get('minPrice'));
  let maxPrice = toNumber(params.get('maxPrice'));
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];

  return {
    q: (params.get('q') ?? '').trim(),
    brands: Array.from(
      new Set(
        (params.get('brands') ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ),
    minPrice,
    maxPrice,
    rating: ratingRaw >= 1 && ratingRaw <= 4 ? ratingRaw : undefined,
    inStock: toBool(params.get('inStock')),
    onSale: mode === 'deals' || toBool(params.get('onSale')),
    sort,
    page: Number.isFinite(pageRaw) && pageRaw > 1 ? pageRaw : 1,
    limit,
  };
}

function writeParam(next: URLSearchParams, key: FilterKey, value: unknown, mode: ListingMode) {
  const isDefault =
    value === undefined ||
    value === null ||
    value === '' ||
    value === false ||
    (Array.isArray(value) && value.length === 0) ||
    (key === 'page' && value === 1) ||
    (key === 'limit' && value === DEFAULT_PAGE_SIZE) ||
    (key === 'sort' && value === defaultSortFor(mode)) ||
    (key === 'onSale' && mode === 'deals');
  if (isDefault) next.delete(key);
  else next.set(key, Array.isArray(value) ? value.join(',') : String(value));
}

/**
 * URL-driven listing filters. The query string is the single source of truth; every setter
 * writes back to it (resetting to page 1 whenever the result set changes).
 */
export function useProductFilters(mode: ListingMode) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { slug } = useParams();
  const categorySlug = mode === 'category' ? slug : undefined;

  const filters = useMemo(() => parseFilters(searchParams, mode), [searchParams, mode]);

  const setFilters = useCallback(
    (patch: FilterPatch) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const keys = Object.keys(patch) as FilterKey[];
          for (const key of keys) writeParam(next, key, patch[key], mode);
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { preventScrollReset: true },
      );
    },
    [setSearchParams, mode],
  );

  const setFilter = useCallback(
    <K extends FilterKey>(key: K, value: ProductFilters[K] | undefined) => setFilters({ [key]: value } as FilterPatch),
    [setFilters],
  );

  const toggleBrand = useCallback(
    (brandSlug: string) => {
      const brands = filters.brands.includes(brandSlug)
        ? filters.brands.filter((b) => b !== brandSlug)
        : [...filters.brands, brandSlug];
      setFilters({ brands });
    },
    [filters.brands, setFilters],
  );

  const clearAll = useCallback(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams();
        for (const key of ['sort', 'limit'] as const) {
          const value = prev.get(key);
          if (value) next.set(key, value);
        }
        const q = prev.get('q');
        if (mode === 'search' && q) next.set('q', q);
        return next;
      },
      { preventScrollReset: true },
    );
  }, [setSearchParams, mode]);

  const activeCount =
    filters.brands.length +
    (filters.minPrice !== undefined || filters.maxPrice !== undefined ? 1 : 0) +
    (filters.rating ? 1 : 0) +
    (filters.inStock ? 1 : 0) +
    (filters.onSale && mode !== 'deals' ? 1 : 0) +
    (filters.q && mode !== 'search' ? 1 : 0);

  /** Query without `page` — used for infinite lists and as the stable "result set" identity. */
  const baseQuery = useMemo<ProductQueryInput>(
    () => ({
      q: filters.q || undefined,
      category: categorySlug,
      brands: filters.brands.length ? filters.brands : undefined,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      rating: filters.rating,
      inStock: filters.inStock || undefined,
      onSale: filters.onSale || undefined,
      isNew: mode === 'new' || undefined,
      sort: filters.sort,
      limit: filters.limit,
    }),
    [filters, categorySlug, mode],
  );

  const query = useMemo<ProductQueryInput>(() => ({ ...baseQuery, page: filters.page }), [baseQuery, filters.page]);

  return {
    filters,
    query,
    baseQuery,
    categorySlug,
    activeCount,
    searchParams,
    setFilter,
    setFilters,
    toggleBrand,
    clearAll,
  };
}

export type ProductFiltersApi = ReturnType<typeof useProductFilters>;
