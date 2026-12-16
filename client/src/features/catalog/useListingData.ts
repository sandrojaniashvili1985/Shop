import { useCallback, useState } from 'react';
import type { ProductFacets, ProductListResponse, ProductQueryInput, ProductSummary } from '@shop/shared';
import { STORAGE_KEYS } from '@/lib/constants';
import { useInfiniteProducts, useProducts } from './hooks';

export type ListingViewMode = 'pagination' | 'loadmore';

function readViewMode(): ListingViewMode {
  try {
    return localStorage.getItem(STORAGE_KEYS.listingMode) === 'loadmore' ? 'loadmore' : 'pagination';
  } catch {
    return 'pagination';
  }
}

/** Pagination vs. "Load more" preference, persisted in localStorage. */
export function useListingViewMode() {
  const [mode, setMode] = useState<ListingViewMode>(readViewMode);
  const update = useCallback((next: ListingViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEYS.listingMode, next);
    } catch {
      /* storage unavailable (private mode) — keep in-memory preference */
    }
  }, []);
  return [mode, update] as const;
}

/** Returns the latest defined value, holding on to the previous one while the next is loading. */
function useLastDefined<T>(value: T | undefined, resetKey?: string) {
  const [state, setState] = useState<{ value: T | undefined; key?: string }>({ value, key: resetKey });
  if (state.key !== resetKey) setState({ value, key: resetKey });
  else if (value !== undefined && value !== state.value) setState({ value, key: resetKey });
  return value ?? (state.key === resetKey ? state.value : undefined);
}

export interface ListingData {
  products: ProductSummary[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  facets?: ProductFacets;
  category: ProductListResponse['category'];
  /** First load for the current result set — show skeletons. */
  isLoading: boolean;
  /** Background refetch with stale results on screen — show a subtle overlay. */
  isRefreshing: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
}

/** Unifies paginated and infinite product queries behind one shape for the listing page. */
export function useListingData(
  query: ProductQueryInput,
  baseQuery: ProductQueryInput,
  viewMode: ListingViewMode,
  /** Facets & category are kept across filter changes, but reset when the category itself changes. */
  scopeKey: string,
): ListingData {
  const paged = useProducts(query, viewMode === 'pagination');
  const infinite = useInfiniteProducts(baseQuery, viewMode === 'loadmore');

  const isPaged = viewMode === 'pagination';
  const pages = infinite.data?.pages ?? [];
  const first = isPaged ? paged.data : pages[0];
  const last = isPaged ? paged.data : pages[pages.length - 1];

  const facets = useLastDefined(first?.facets, scopeKey);
  const category = useLastDefined(first?.category ?? undefined, scopeKey) ?? null;

  if (isPaged) {
    return {
      products: paged.data?.items ?? [],
      total: paged.data?.total ?? 0,
      page: paged.data?.page ?? 1,
      pages: paged.data?.pages ?? 0,
      limit: paged.data?.limit ?? Number(query.limit ?? 12),
      facets,
      category,
      isLoading: paged.isPending,
      isRefreshing: paged.isFetching && !paged.isPending,
      isError: paged.isError && !paged.data,
      error: paged.error,
      refetch: () => void paged.refetch(),
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: () => undefined,
    };
  }

  return {
    products: pages.flatMap((p) => p.items),
    total: last?.total ?? 0,
    page: last?.page ?? 1,
    pages: last?.pages ?? 0,
    limit: last?.limit ?? Number(baseQuery.limit ?? 12),
    facets,
    category,
    isLoading: infinite.isPending,
    isRefreshing: infinite.isFetching && !infinite.isPending && !infinite.isFetchingNextPage,
    isError: infinite.isError && !infinite.data,
    error: infinite.error,
    refetch: () => void infinite.refetch(),
    hasNextPage: !!infinite.hasNextPage,
    isFetchingNextPage: infinite.isFetchingNextPage,
    fetchNextPage: () => void infinite.fetchNextPage(),
  };
}
