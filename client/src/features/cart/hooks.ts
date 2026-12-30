import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { roundMoney, type CartLine, type ProductSummary, type ProductVariant } from '@shop/shared';
import { cartApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { t } from '@/lib/i18n';
import { selectIsAuthenticated, useAuthStore } from '@/stores/authStore';
import { guestLineId, useGuestCartStore } from '@/stores/cartStore';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';

export interface CartView {
  lines: CartLine[];
  count: number;
  subtotal: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

/** Unified cart view: server cart for signed-in users, hydrated guest cart otherwise. */
export function useCart(): CartView {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const authStatus = useAuthStore((s) => s.status);
  const guestItems = useGuestCartStore((s) => s.items);
  // Quantity changes don't need a refetch: they're applied locally below.
  const guestKey = useMemo(() => guestItems.map((i) => guestLineId(i.productId, i.variantId)).join('|'), [guestItems]);

  const serverCart = useQuery({ queryKey: qk.cart, queryFn: cartApi.get, enabled: isAuthenticated });
  const guestCart = useQuery({
    queryKey: qk.cartPreview(guestKey),
    queryFn: () => cartApi.preview(useGuestCartStore.getState().items),
    enabled: authStatus === 'guest' && guestItems.length > 0,
    placeholderData: keepPreviousData,
  });

  const active = isAuthenticated ? serverCart : guestCart;
  const lines = useMemo(() => {
    if (isAuthenticated) return serverCart.data ?? [];
    if (!guestItems.length) return [];
    const qty = new Map(guestItems.map((i) => [guestLineId(i.productId, i.variantId), i.quantity]));
    return (guestCart.data ?? [])
      .filter((l) => qty.has(l.id))
      .map((l) => {
        const max = Math.max(1, l.variant ? l.variant.stock : l.product.stock);
        return { ...l, quantity: Math.min(qty.get(l.id)!, max) };
      });
  }, [isAuthenticated, serverCart.data, guestCart.data, guestItems]);

  const count = isAuthenticated
    ? lines.reduce((n, l) => n + l.quantity, 0)
    : guestItems.reduce((n, i) => n + i.quantity, 0);
  const subtotal = roundMoney(lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0));

  return {
    lines,
    count,
    subtotal,
    isLoading: authStatus === 'loading' || (active.isPending && active.fetchStatus !== 'idle'),
    isError: active.isError,
    refetch: () => void active.refetch(),
  };
}

export function useCartActions() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const queryClient = useQueryClient();
  const openCart = useUiStore((s) => s.openCart);

  const setCart = (lines: CartLine[]) => queryClient.setQueryData(qk.cart, lines);
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const addMutation = useMutation({
    mutationFn: async (input: { product: ProductSummary; variant?: ProductVariant | null; quantity: number }) => {
      const body = { productId: input.product.id, variantId: input.variant?.id ?? null, quantity: input.quantity };
      if (isAuthenticated) setCart(await cartApi.add(body));
      else useGuestCartStore.getState().add(body, input.variant ? input.variant.stock : input.product.stock);
      return input;
    },
    onSuccess: ({ product, quantity }) => {
      toast.success(t('Added to cart'), {
        description: `${quantity} × ${product.name}`,
        action: { label: t('View cart'), onClick: openCart },
      });
    },
    onError,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ lineId, quantity }: { lineId: string; quantity: number }) => {
      if (isAuthenticated) setCart(await cartApi.update(lineId, quantity));
      else useGuestCartStore.getState().setQuantity(lineId, quantity);
    },
    onError,
  });

  const removeMutation = useMutation({
    mutationFn: async (lineId: string) => {
      if (isAuthenticated) setCart(await cartApi.remove(lineId));
      else useGuestCartStore.getState().remove(lineId);
    },
    onError,
  });

  const clear = async () => {
    if (isAuthenticated) {
      await cartApi.clear();
      setCart([]);
    } else useGuestCartStore.getState().clear();
  };

  return {
    add: addMutation.mutateAsync,
    isAdding: addMutation.isPending,
    updateQuantity: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
    remove: removeMutation.mutate,
    clear,
  };
}
