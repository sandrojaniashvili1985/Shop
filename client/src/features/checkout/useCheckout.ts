import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { CheckoutInput } from '@shop/shared';
import { authApi, ordersApi, paymentsApi } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import { STEP_IDS, createDraft, loadDraft, saveDraft, type CheckoutDraft, type CheckoutStepId } from './draft';

/**
 * Checkout wizard state: the draft (persisted to sessionStorage) and
 * the current step (kept in the `?step=` search param so browser back/forward moves between steps).
 */
export function useCheckoutFlow() {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id ?? '';
  const [draft, setDraft] = useState<CheckoutDraft>(() => loadDraft(userId) ?? createDraft(userId, user?.email ?? ''));
  const [params, setParams] = useSearchParams();
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!finishedRef.current) saveDraft(draft);
  }, [draft]);

  const updateDraft = useCallback((patch: Partial<CheckoutDraft>) => setDraft((d) => ({ ...d, ...patch })), []);

  const completed: Record<CheckoutStepId, boolean> = {
    shipping: !!draft.address && !!draft.email,
    delivery: draft.deliveryConfirmed,
    payment: !!draft.paymentMethod,
    review: false,
  };
  const firstIncomplete = STEP_IDS.findIndex((id) => !completed[id]);
  const maxIndex = firstIncomplete === -1 ? STEP_IDS.length - 1 : firstIncomplete;
  const requestedIndex = STEP_IDS.indexOf(params.get('step') as CheckoutStepId);
  const stepIndex = requestedIndex === -1 ? maxIndex : Math.min(requestedIndex, maxIndex);
  const step = STEP_IDS[stepIndex];

  useEffect(() => {
    if (params.get('step') !== step) setParams({ step }, { replace: true });
  }, [params, step, setParams]);

  const goTo = useCallback((next: CheckoutStepId) => setParams({ step: next }), [setParams]);

  /** Stops saving the draft; `completeCheckout` clears it. */
  const finish = useCallback(() => {
    finishedRef.current = true;
  }, []);

  return { draft, updateDraft, step, stepIndex, maxIndex, completed, goTo, finish };
}

export type CheckoutFlow = ReturnType<typeof useCheckoutFlow>;

export const usePaymentOptions = () => useQuery({ queryKey: qk.paymentOptions, queryFn: paymentsApi.options, staleTime: 5 * 60_000 });

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CheckoutInput) => {
      // Renews an expired session first; otherwise the order would be placed as a guest's.
      if (useAuthStore.getState().user) await authApi.me();
      return ordersApi.create(input);
    },
    onSuccess: (order) => {
      if (!order.redirectUrl) queryClient.setQueryData(qk.order(order.id), order);
      void queryClient.invalidateQueries({ queryKey: ['orders'], predicate: (q) => q.queryKey[1] !== 'detail' });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}
