import type { AddressInput, DeliveryMethodId, PaymentMethod } from '@shop/shared';
import { STORAGE_KEYS } from '@/lib/constants';
import { t } from '@/lib/i18n';

export const CHECKOUT_STEPS = [
  { id: 'shipping', label: t('Shipping'), description: t('Contact & address') },
  { id: 'delivery', label: t('Delivery'), description: t('Shipping speed') },
  { id: 'payment', label: t('Payment'), description: t('How you’ll pay') },
  { id: 'review', label: t('Review'), description: t('Confirm & pay') },
] as const;

export type CheckoutStepId = (typeof CHECKOUT_STEPS)[number]['id'];
export const STEP_IDS = CHECKOUT_STEPS.map((s) => s.id) as CheckoutStepId[];

/** Checkout progress persisted in sessionStorage. */
export interface CheckoutDraft {
  userId: string;
  email: string;
  address: AddressInput | null;
  addressId: string | null;
  deliveryMethod: DeliveryMethodId;
  deliveryConfirmed: boolean;
  paymentMethod: PaymentMethod | null;
  notes: string;
}

export const createDraft = (userId: string, email: string): CheckoutDraft => ({
  userId,
  email,
  address: null,
  addressId: null,
  deliveryMethod: 'standard',
  deliveryConfirmed: false,
  paymentMethod: null,
  notes: '',
});

export function loadDraft(userId: string): CheckoutDraft | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.checkout);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CheckoutDraft>;
    if (parsed.userId !== userId) return null;
    return { ...createDraft(userId, ''), ...parsed };
  } catch {
    return null;
  }
}

export function saveDraft(draft: CheckoutDraft) {
  try {
    sessionStorage.setItem(STORAGE_KEYS.checkout, JSON.stringify(draft));
  } catch {
    // Ignore quota / private-mode errors: progress simply won't survive a refresh.
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.checkout);
  } catch {
    // ignore
  }
}
