import type { AddressInput, DeliveryMethodId } from '@shop/shared';
import { STORAGE_KEYS } from '@/lib/constants';

export const CHECKOUT_STEPS = [
  { id: 'shipping', label: 'Shipping', description: 'Contact & address' },
  { id: 'delivery', label: 'Delivery', description: 'Shipping speed' },
  { id: 'payment', label: 'Payment', description: 'Card details' },
  { id: 'review', label: 'Review', description: 'Confirm & pay' },
] as const;

export type CheckoutStepId = (typeof CHECKOUT_STEPS)[number]['id'];
export const STEP_IDS = CHECKOUT_STEPS.map((s) => s.id) as CheckoutStepId[];

/** Checkout progress persisted in sessionStorage. Never contains payment data. */
export interface CheckoutDraft {
  userId: string;
  email: string;
  address: AddressInput | null;
  addressId: string | null;
  deliveryMethod: DeliveryMethodId;
  deliveryConfirmed: boolean;
  notes: string;
}

export const createDraft = (userId: string, email: string): CheckoutDraft => ({
  userId,
  email,
  address: null,
  addressId: null,
  deliveryMethod: 'standard',
  deliveryConfirmed: false,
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
