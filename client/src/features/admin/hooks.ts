import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type {
  AdminBrandInput,
  AdminCategoryInput,
  AdminCouponInput,
  AdminProductDetail,
  AdminProductInput,
  OrderStatus,
  Role,
} from '@shop/shared';
import { adminApi, type AdminListParams } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

export const ADMIN_PAGE_SIZE = 20;
export type StatsRange = 7 | 30 | 90;

const CATALOG_KEYS: QueryKey[] = [['products'], qk.categories, qk.brands, qk.home];

/* ----------------------------- URL list state ----------------------------- */

/** Keeps list state (page, q and the given filters) in the URL search params. */
export function useListParams<F extends string = never>(filterKeys: readonly F[] = [], limit = ADMIN_PAGE_SIZE) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const q = searchParams.get('q') ?? '';
  const filters = Object.fromEntries(filterKeys.map((k) => [k, searchParams.get(k) ?? ''])) as Record<F, string>;

  const update = useCallback(
    (patch: Record<string, string | number | null | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === undefined || value === '' || (key === 'page' && Number(value) <= 1)) next.delete(key);
            else next.set(key, String(value));
          }
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const params: AdminListParams = { page, limit };
  if (q.trim()) params.q = q.trim();
  for (const [k, v] of Object.entries(filters) as [string, string][]) if (v) params[k] = v;

  return {
    page,
    q,
    filters,
    params,
    setPage: (p: number) => update({ page: p }),
    setQ: (value: string) => update({ q: value }),
    setFilter: (key: F, value: string) => update({ [key]: value }),
    reset: () => update(Object.fromEntries([['q', null], ...filterKeys.map((k) => [k, null])])),
  };
}

/* ------------------------------ Mutation helper ------------------------------ */

interface AdminMutationOptions<TData, TVars> {
  mutationFn: (vars: TVars) => Promise<TData>;
  success?: string | ((data: TData, vars: TVars) => string);
  invalidate?: QueryKey[];
  /** Set to false when the caller renders the error itself (e.g. server field errors). */
  toastError?: boolean;
  onSuccess?: (data: TData, vars: TVars) => void;
}

function useAdminMutation<TData, TVars>(options: AdminMutationOptions<TData, TVars>) {
  const queryClient = useQueryClient();
  return useMutation<TData, unknown, TVars>({
    mutationFn: options.mutationFn,
    onSuccess: (data, vars) => {
      options.onSuccess?.(data, vars);
      for (const key of [qk.admin.all, ...(options.invalidate ?? [])]) void queryClient.invalidateQueries({ queryKey: key });
      const message = typeof options.success === 'function' ? options.success(data, vars) : options.success;
      if (message) toast.success(message);
    },
    onError: (error) => {
      if (options.toastError !== false) toast.error(getErrorMessage(error));
    },
  });
}

/* --------------------------------- Stats --------------------------------- */

export const useAdminStats = (range: StatsRange) =>
  useQuery({ queryKey: qk.admin.stats(range), queryFn: () => adminApi.stats(range), placeholderData: keepPreviousData });

/* -------------------------------- Products -------------------------------- */

export const useAdminProducts = (params: AdminListParams) =>
  useQuery({ queryKey: qk.admin.products(params), queryFn: () => adminApi.products(params), placeholderData: keepPreviousData });

export const useAdminProduct = (id: string | undefined) =>
  useQuery({ queryKey: qk.admin.product(id ?? ''), queryFn: () => adminApi.product(id!), enabled: !!id, staleTime: 0 });

export function useSaveProduct() {
  const queryClient = useQueryClient();
  return useAdminMutation<AdminProductDetail, { id?: string; body: AdminProductInput }>({
    mutationFn: ({ id, body }) => (id ? adminApi.updateProduct(id, body) : adminApi.createProduct(body)),
    success: (_, { id }) => (id ? t('Product saved') : t('Product created')),
    invalidate: CATALOG_KEYS,
    toastError: false,
    onSuccess: (product) => queryClient.setQueryData(qk.admin.product(product.id), product),
  });
}

export const useDeleteProduct = () =>
  useAdminMutation<unknown, { id: string; name: string }>({
    mutationFn: ({ id }) => adminApi.deleteProduct(id),
    success: (_, { name }) => t('“{value}” deleted', { value: name }),
    invalidate: CATALOG_KEYS,
  });

export const useUploadImage = () =>
  useMutation({
    mutationFn: (file: File) => adminApi.upload(file),
    onError: (error) => toast.error(getErrorMessage(error, t('Upload failed'))),
  });

/* ------------------------------- Categories ------------------------------- */

export const useAdminCategories = () => useQuery({ queryKey: qk.admin.categories, queryFn: adminApi.categories });

export const useSaveCategory = () =>
  useAdminMutation({
    mutationFn: ({ id, body }: { id?: string; body: AdminCategoryInput }) =>
      id ? adminApi.updateCategory(id, body) : adminApi.createCategory(body),
    success: (_, { id }) => (id ? t('Category updated') : t('Category created')),
    invalidate: CATALOG_KEYS,
    toastError: false,
  });

export const useDeleteCategory = () =>
  useAdminMutation({
    mutationFn: ({ id }: { id: string; name: string }) => adminApi.deleteCategory(id),
    success: (_, { name }) => t('“{value}” deleted', { value: name }),
    invalidate: CATALOG_KEYS,
  });

/* --------------------------------- Brands --------------------------------- */

export const useAdminBrands = () => useQuery({ queryKey: qk.admin.brands, queryFn: adminApi.brands });

export const useSaveBrand = () =>
  useAdminMutation({
    mutationFn: ({ id, body }: { id?: string; body: AdminBrandInput }) =>
      id ? adminApi.updateBrand(id, body) : adminApi.createBrand(body),
    success: (_, { id }) => (id ? t('Brand updated') : t('Brand created')),
    invalidate: CATALOG_KEYS,
    toastError: false,
  });

export const useDeleteBrand = () =>
  useAdminMutation({
    mutationFn: ({ id }: { id: string; name: string }) => adminApi.deleteBrand(id),
    success: (_, { name }) => t('“{value}” deleted', { value: name }),
    invalidate: CATALOG_KEYS,
  });

/* --------------------------------- Orders --------------------------------- */

export const useAdminOrders = (params: AdminListParams) =>
  useQuery({ queryKey: qk.admin.orders(params), queryFn: () => adminApi.orders(params), placeholderData: keepPreviousData });

export const useAdminOrder = (id: string | undefined) =>
  useQuery({ queryKey: qk.admin.order(id ?? ''), queryFn: () => adminApi.order(id!), enabled: !!id });

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useAdminMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => adminApi.updateOrderStatus(id, status),
    success: (order) => t('Order {orderNumber} updated', { orderNumber: order.orderNumber }),
    // Cancelling restocks products, and customers see their own order caches.
    invalidate: [['orders'], ['products'], qk.home],
    onSuccess: (order) => queryClient.setQueryData(qk.admin.order(order.id), order),
  });
}

export function useRefundOrder() {
  const queryClient = useQueryClient();
  return useAdminMutation({
    mutationFn: (id: string) => adminApi.refundOrder(id),
    success: (order) =>
      order.paymentStatus === 'REFUNDED' ? t('Payment refunded') : t('Refund requested. The status changes once the bank confirms it.'),
    onSuccess: (order) => queryClient.setQueryData(qk.admin.order(order.id), order),
  });
}

/* ---------------------------------- Users ---------------------------------- */

export const useAdminUsers = (params: AdminListParams) =>
  useQuery({ queryKey: qk.admin.users(params), queryFn: () => adminApi.users(params), placeholderData: keepPreviousData });

export const useUpdateUserRole = () =>
  useAdminMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => adminApi.updateUserRole(id, role),
    success: (user) =>
      user.role === 'ADMIN' ? t('{firstName} {lastName} is now an admin', { firstName: user.firstName, lastName: user.lastName }) : t('{firstName} {lastName} is now a customer', { firstName: user.firstName, lastName: user.lastName }),
  });

/* --------------------------------- Reviews --------------------------------- */

export const useAdminReviews = (params: AdminListParams) =>
  useQuery({ queryKey: qk.admin.reviews(params), queryFn: () => adminApi.reviews(params), placeholderData: keepPreviousData });

export const useModerateReview = () =>
  useAdminMutation({
    mutationFn: ({ id, isApproved }: { id: string; isApproved: boolean }) => adminApi.moderateReview(id, isApproved),
    success: (review) => (review.isApproved ? t('Review approved') : t('Review hidden')),
    invalidate: [['products'], qk.home],
  });

export const useDeleteReview = () =>
  useAdminMutation({
    mutationFn: (id: string) => adminApi.deleteReview(id),
    success: t('Review deleted'),
    invalidate: [['products'], qk.home],
  });

/* --------------------------------- Coupons --------------------------------- */

export const useAdminCoupons = () => useQuery({ queryKey: qk.admin.coupons, queryFn: adminApi.coupons });

export const useSaveCoupon = () =>
  useAdminMutation({
    mutationFn: ({ id, body }: { id?: string; body: AdminCouponInput }) =>
      id ? adminApi.updateCoupon(id, body) : adminApi.createCoupon(body),
    success: (coupon, { id }) => (id ? t('{code} updated', { code: coupon.code }) : t('{code} created', { code: coupon.code })),
    toastError: false,
  });

export const useDeleteCoupon = () =>
  useAdminMutation({
    mutationFn: ({ id }: { id: string; code: string }) => adminApi.deleteCoupon(id),
    success: (_, { code }) => t('{code} deleted', { code }),
  });

/* --------------------------------- Messages --------------------------------- */

export const useAdminMessages = (params: AdminListParams) =>
  useQuery({ queryKey: qk.admin.messages(params), queryFn: () => adminApi.messages(params), placeholderData: keepPreviousData });

export const useMarkMessageRead = () =>
  useAdminMutation({ mutationFn: (id: string) => adminApi.markMessageRead(id) });
