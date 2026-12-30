import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CouponResult } from '@shop/shared';
import { ordersApi } from '@/api/endpoints';
import { getErrorMessage, getErrorStatus } from '@/api/client';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

/** sessionStorage key holding the applied coupon code, shared by the cart and checkout pages. */
export const COUPON_STORAGE_KEY = 'lm-coupon';

export function readStoredCoupon(): string | null {
  try {
    return sessionStorage.getItem(COUPON_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeCoupon(code: string | null) {
  try {
    if (code) sessionStorage.setItem(COUPON_STORAGE_KEY, code);
    else sessionStorage.removeItem(COUPON_STORAGE_KEY);
  } catch {
    // Storage may be unavailable (private mode); the coupon then just isn't persisted.
  }
}

const couponKey = (code: string | null, subtotal: number) => ['coupon', code, subtotal] as const;

/**
 * Applied coupon state for a given subtotal. The code is persisted in sessionStorage and re-validated
 * whenever the subtotal changes; it's dropped (with a toast) once the server rejects it.
 */
export function useCoupon(subtotal: number) {
  const queryClient = useQueryClient();
  const [code, setCodeState] = useState<string | null>(readStoredCoupon);
  const droppedRef = useRef<string | null>(null);

  const setCode = useCallback((next: string | null) => {
    storeCoupon(next);
    setCodeState(next);
  }, []);

  const validation = useQuery({
    queryKey: couponKey(code, subtotal),
    queryFn: () => ordersApi.validateCoupon(code!, subtotal),
    enabled: !!code && subtotal > 0,
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (!code || !validation.isError) return;
    const status = getErrorStatus(validation.error);
    if ((status === 400 || status === 404) && droppedRef.current !== code) {
      droppedRef.current = code;
      toast.warning(t('Coupon {code} was removed', { code }), { description: getErrorMessage(validation.error) });
      setCode(null);
    }
  }, [code, validation.isError, validation.error, setCode]);

  const apply = useMutation({
    mutationFn: (raw: string) => ordersApi.validateCoupon(raw.trim().toUpperCase(), subtotal),
    onSuccess: (result) => {
      queryClient.setQueryData(couponKey(result.code, subtotal), result);
      droppedRef.current = null;
      setCode(result.code);
      toast.success(t('Coupon {code} applied', { code: result.code }), { description: result.description });
    },
  });

  const resetApply = apply.reset;
  const remove = useCallback(() => {
    setCode(null);
    resetApply();
  }, [setCode, resetApply]);

  const data = validation.data;
  const coupon: CouponResult | null = code && data && data.code === code ? data : null;

  return {
    code,
    coupon,
    discount: coupon?.discount ?? 0,
    isValidating: !!code && validation.isFetching,
    apply: apply.mutate,
    isApplying: apply.isPending,
    applyError: apply.isError ? getErrorMessage(apply.error, t('This coupon code is invalid')) : null,
    resetApplyError: resetApply,
    remove,
  };
}

export type CouponState = ReturnType<typeof useCoupon>;
