import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CartLine, ProductSummary } from '@shop/shared';
import { cartApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { selectIsAuthenticated, useAuthStore } from '@/stores/authStore';
import { useGuestCartStore } from '@/stores/cartStore';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';

/** Products that can be added straight from the wishlist (no option picking required). */
export const isQuickAddable = (p: ProductSummary) => !p.hasVariants && p.stock > 0;

/** Adds several wishlist products to the cart in one go, with a single summary toast. */
export function useAddAllToCart() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const queryClient = useQueryClient();
  const openCart = useUiStore((s) => s.openCart);

  return useMutation({
    mutationFn: async (products: ProductSummary[]) => {
      if (!isAuthenticated) {
        const store = useGuestCartStore.getState();
        products.forEach((p) => store.add({ productId: p.id, variantId: null, quantity: 1 }, p.stock));
        return { added: products.length, failed: 0 };
      }
      let lines: CartLine[] | null = null;
      let failed = 0;
      for (const p of products) {
        try {
          lines = await cartApi.add({ productId: p.id, variantId: null, quantity: 1 });
        } catch {
          failed++;
        }
      }
      if (lines) queryClient.setQueryData(qk.cart, lines);
      return { added: products.length - failed, failed };
    },
    onSuccess: ({ added, failed }) => {
      if (added === 0) {
        toast.error(t('Items could not be added to your cart'));
        return;
      }
      toast.success(t('{count} added to cart', { count: pluralize(added, 'item') }), {
        description: failed ? t('{failed} could not be added (stock may have changed).', { failed }) : undefined,
        action: { label: t('View cart'), onClick: openCart },
      });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
