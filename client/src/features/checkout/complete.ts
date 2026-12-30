import type { Order } from '@shop/shared';
import { storeCoupon } from '@/features/cart/useCoupon';
import { STORAGE_KEYS } from '@/lib/constants';
import { guestLineId, useGuestCartStore } from '@/stores/cartStore';
import { clearDraft } from './draft';

/** Remembers which order this browser is paying for, before leaving for the bank's page. */
export function rememberPendingOrder(orderId: string) {
  try {
    localStorage.setItem(STORAGE_KEYS.pendingOrder, orderId);
  } catch {
    // Without storage the cart simply isn't emptied automatically.
  }
}

/** Clears the checkout after a confirmed order. Does nothing when an old order is only being looked at again. */
export function completeCheckout(order: Order) {
  try {
    if (localStorage.getItem(STORAGE_KEYS.pendingOrder) !== order.id) return false;
    localStorage.removeItem(STORAGE_KEYS.pendingOrder);
  } catch {
    return false;
  }
  clearDraft();
  storeCoupon(null);
  const { remove } = useGuestCartStore.getState();
  for (const item of order.items) if (item.productId) remove(guestLineId(item.productId, item.variantId));
  return true;
}
