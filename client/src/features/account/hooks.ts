import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  MAX_CART_QUANTITY,
  type Address,
  type CartLine,
  type ChangePasswordInput,
  type Order,
  type Paginated,
  type SavedAddressInput,
  type UpdateProfileInput,
} from '@shop/shared';
import { accountApi, authApi, cartApi, catalogApi, ordersApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { variantLabel } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';

export const ORDERS_PAGE_SIZE = 10;

/* -------------------------------- Orders -------------------------------- */

export function useOrders(page = 1) {
  return useQuery({
    queryKey: qk.orders(page),
    queryFn: () => ordersApi.list(page, ORDERS_PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
}

export function useOrder(id: string | undefined) {
  return useQuery({
    queryKey: qk.order(id ?? ''),
    queryFn: () => ordersApi.get(id!),
    enabled: !!id,
  });
}

const isPaginated = (value: unknown): value is Paginated<Order> =>
  !!value && typeof value === 'object' && 'pages' in value && Array.isArray((value as Paginated<Order>).items);

/** Writes an updated order into the detail cache and every cached orders page. */
export function syncOrderCaches(queryClient: QueryClient, order: Order) {
  queryClient.setQueryData(qk.order(order.id), order);
  queryClient.setQueriesData<unknown>({ queryKey: ['orders'] }, (old: unknown) =>
    isPaginated(old) ? { ...old, items: old.items.map((o) => (o.id === order.id ? order : o)) } : old,
  );
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ordersApi.cancel(id),
    onSuccess: (order) => {
      syncOrderCaches(queryClient, order);
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Order cancelled', { description: `Order ${order.orderNumber} has been cancelled.` });
    },
    onError: (error) => toast.error('Could not cancel order', { description: getErrorMessage(error) }),
  });
}

/** Re-adds the still-available items of a past order to the cart (matching variants by label). */
export function useBuyAgain() {
  const queryClient = useQueryClient();
  const openCart = useUiStore((s) => s.openCart);
  return useMutation({
    mutationFn: async (order: Order) => {
      const ids = [...new Set(order.items.map((i) => i.productId).filter((id): id is string => !!id))];
      const products = new Map((await catalogApi.byIds(ids)).map((p) => [p.id, p]));
      let lines: CartLine[] | null = null;
      let added = 0;
      for (const item of order.items) {
        const product = item.productId ? products.get(item.productId) : undefined;
        if (!product || product.stock <= 0) continue;
        let variantId: string | null = null;
        let available = product.stock;
        if (product.hasVariants) {
          const detail = await queryClient.fetchQuery({
            queryKey: qk.product(product.slug),
            queryFn: () => catalogApi.product(product.slug),
          });
          const variant = detail.variants.find((v) => variantLabel(v) === item.variantLabel && v.stock > 0);
          if (!variant) continue;
          variantId = variant.id;
          available = variant.stock;
        }
        try {
          lines = await cartApi.add({
            productId: product.id,
            variantId,
            quantity: Math.min(item.quantity, available, MAX_CART_QUANTITY),
          });
          added++;
        } catch {
          // Skip items that can no longer be added (e.g. stock changed meanwhile).
        }
      }
      if (lines) queryClient.setQueryData(qk.cart, lines);
      return { added, skipped: order.items.length - added };
    },
    onSuccess: ({ added, skipped }) => {
      if (added === 0) {
        toast.warning('No items could be added', { description: 'The items from this order are no longer available.' });
        return;
      }
      toast.success(`${added} ${added === 1 ? 'item' : 'items'} added to cart`, {
        description: skipped > 0 ? `${skipped} unavailable ${skipped === 1 ? 'item was' : 'items were'} skipped.` : undefined,
        action: { label: 'View cart', onClick: openCart },
      });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

/* ------------------------------- Addresses ------------------------------- */

export function useAddresses(enabled = true) {
  return useQuery({ queryKey: qk.addresses, queryFn: accountApi.addresses, enabled });
}

export function useAddressMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.addresses });

  const create = useMutation({
    mutationFn: (body: SavedAddressInput) => accountApi.createAddress(body),
    onSuccess: () => refresh(),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: SavedAddressInput }) => accountApi.updateAddress(id, body),
    onSuccess: () => refresh(),
  });
  const remove = useMutation({
    mutationFn: (id: string) => accountApi.deleteAddress(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<Address[]>(qk.addresses, (old) => old?.filter((a) => a.id !== id));
      void refresh();
      toast.success('Address deleted');
    },
    onError: (error) => toast.error('Could not delete address', { description: getErrorMessage(error) }),
  });
  const setDefault = useMutation({
    mutationFn: (id: string) => accountApi.setDefaultAddress(id),
    onSuccess: (addresses) => {
      queryClient.setQueryData(qk.addresses, addresses);
      toast.success('Default address updated');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return { create, update, remove, setDefault };
}

/* -------------------------------- Profile -------------------------------- */

export function useUpdateProfile() {
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: (body: UpdateProfileInput) => accountApi.updateProfile(body),
    onSuccess: (user) => setUser(user),
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: (body: ChangePasswordInput) => authApi.changePassword(body) });
}
