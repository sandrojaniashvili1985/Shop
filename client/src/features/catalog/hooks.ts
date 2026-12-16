import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ProductQueryInput } from '@shop/shared';
import { catalogApi, type ReviewSort } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';

const LONG_STALE = 10 * 60_000;

export const useHome = () => useQuery({ queryKey: qk.home, queryFn: catalogApi.home });

export const useCategories = () =>
  useQuery({ queryKey: qk.categories, queryFn: catalogApi.categories, staleTime: LONG_STALE });

export const useCategory = (slug: string | undefined) =>
  useQuery({ queryKey: qk.category(slug ?? ''), queryFn: () => catalogApi.category(slug!), enabled: !!slug });

export const useBrands = () => useQuery({ queryKey: qk.brands, queryFn: catalogApi.brands, staleTime: LONG_STALE });

export const useProducts = (query: ProductQueryInput, enabled = true) =>
  useQuery({
    queryKey: qk.products(query),
    queryFn: () => catalogApi.products(query),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useInfiniteProducts = (query: ProductQueryInput, enabled = true) =>
  useInfiniteQuery({
    queryKey: qk.productsInfinite(query),
    queryFn: ({ pageParam }) => catalogApi.products({ ...query, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
    enabled,
  });

export const useProduct = (slug: string | undefined) =>
  useQuery({ queryKey: qk.product(slug ?? ''), queryFn: () => catalogApi.product(slug!), enabled: !!slug });

export const useRelatedProducts = (slug: string | undefined) =>
  useQuery({ queryKey: qk.related(slug ?? ''), queryFn: () => catalogApi.related(slug!), enabled: !!slug });

export const useProductsByIds = (ids: string[]) =>
  useQuery({ queryKey: qk.byIds(ids), queryFn: () => catalogApi.byIds(ids), enabled: ids.length > 0 });

export const useReviews = (slug: string, page: number, sort: ReviewSort) =>
  useQuery({
    queryKey: qk.reviews(slug, page, sort),
    queryFn: () => catalogApi.reviews(slug, { page, limit: 5, sort }),
    placeholderData: keepPreviousData,
  });
