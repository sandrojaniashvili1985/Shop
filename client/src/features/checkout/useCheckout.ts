import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { CheckoutInput, PaymentInput } from '@shop/shared';
import { ordersApi } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import { storeCoupon } from '@/features/cart/useCoupon';
import { useAuthStore } from '@/stores/authStore';
import { STEP_IDS, clearDraft, createDraft, loadDraft, saveDraft, type CheckoutDraft, type CheckoutStepId } from './draft';

/**
 * Checkout wizard state: the draft (persisted to sessionStorage), the in-memory payment details and
 * the current step (kept in the `?step=` search param so browser back/forward moves between steps).
 */
export function useCheckoutFlow() {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id ?? '';
  const [draft, setDraft] = useState<CheckoutDraft>(() => loadDraft(userId) ?? createDraft(userId, user?.email ?? ''));
  const [payment, setPayment] = useState<PaymentInput | null>(null);
  const [params, setParams] = useSearchParams();
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!finishedRef.current) saveDraft(draft);
  }, [draft]);

  const updateDraft = useCallback((patch: Partial<CheckoutDraft>) => setDraft((d) => ({ ...d, ...patch })), []);

  const completed: Record<CheckoutStepId, boolean> = {
    shipping: !!draft.address && !!draft.email,
    delivery: draft.deliveryConfirmed,
    payment: !!payment,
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

  const finish = useCallback(() => {
    finishedRef.current = true;
    clearDraft();
    storeCoupon(null);
  }, []);

  return { draft, updateDraft, payment, setPayment, step, stepIndex, maxIndex, completed, goTo, finish };
}

export type CheckoutFlow = ReturnType<typeof useCheckoutFlow>;

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) => ordersApi.create(input),
    onSuccess: (order) => {
      queryClient.setQueryData(qk.order(order.id), order);
      queryClient.setQueryData(qk.cart, []);
      void queryClient.invalidateQueries({ queryKey: qk.cart });
      void queryClient.invalidateQueries({ queryKey: ['orders'], predicate: (q) => q.queryKey[1] !== 'detail' });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}
