import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { ProductSummary } from '@shop/shared';
import { catalogApi, wishlistApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { t } from '@/lib/i18n';
import { selectIsAuthenticated, useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { useGuestWishlistStore } from '@/stores/wishlistStore';

/** Wishlist products: server-side for signed-in users, resolved from local ids for guests. */
export function useWishlist() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const authStatus = useAuthStore((s) => s.status);
  const guestIds = useGuestWishlistStore((s) => s.productIds);

  const server = useQuery({ queryKey: qk.wishlist, queryFn: wishlistApi.get, enabled: isAuthenticated });
  const guest = useQuery({
    queryKey: qk.byIds(guestIds),
    queryFn: () => catalogApi.byIds(guestIds),
    enabled: authStatus === 'guest' && guestIds.length > 0,
  });

  const active = isAuthenticated ? server : guest;
  const products = isAuthenticated ? (server.data ?? []) : guestIds.length ? (guest.data ?? []) : [];
  return {
    products,
    isLoading: authStatus === 'loading' || (active.isPending && active.fetchStatus !== 'idle'),
    isError: active.isError,
    refetch: () => void active.refetch(),
  };
}

export function useWishlistIds() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const guestIds = useGuestWishlistStore((s) => s.productIds);
  const server = useQuery({ queryKey: qk.wishlist, queryFn: wishlistApi.get, enabled: isAuthenticated });
  return useMemo(
    () => new Set(isAuthenticated ? (server.data ?? []).map((p) => p.id) : guestIds),
    [isAuthenticated, server.data, guestIds],
  );
}

export function useToggleWishlist() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const queryClient = useQueryClient();
  const ids = useWishlistIds();

  const mutation = useMutation({
    mutationFn: async (product: ProductSummary) => {
      const wasSaved = ids.has(product.id);
      if (!isAuthenticated) {
        useGuestWishlistStore.getState().toggle(product.id);
        return !wasSaved;
      }
      const previous = queryClient.getQueryData<ProductSummary[]>(qk.wishlist) ?? [];
      queryClient.setQueryData<ProductSummary[]>(
        qk.wishlist,
        wasSaved ? previous.filter((p) => p.id !== product.id) : [product, ...previous],
      );
      try {
        if (wasSaved) await wishlistApi.remove(product.id);
        else await wishlistApi.add(product.id);
      } catch (error) {
        queryClient.setQueryData(qk.wishlist, previous);
        throw error;
      }
      return !wasSaved;
    },
    onSuccess: (added, product) => {
      if (added) toast.success(t('Saved to wishlist'), { description: product.name });
      else toast.info(t('Removed from wishlist'), { description: product.name });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return { toggle: mutation.mutate, isSaved: (id: string) => ids.has(id), count: ids.size };
}
