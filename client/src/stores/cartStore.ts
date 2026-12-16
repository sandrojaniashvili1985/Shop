import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MAX_CART_QUANTITY, type CartItemInput } from '@shop/shared';
import { STORAGE_KEYS } from '@/lib/constants';

export const guestLineId = (productId: string, variantId?: string | null) => `${productId}:${variantId ?? ''}`;

export interface GuestCartItem {
  productId: string;
  variantId: string | null;
  quantity: number;
}

interface CartState {
  items: GuestCartItem[];
  add: (item: CartItemInput, maxQuantity?: number) => void;
  setQuantity: (lineId: string, quantity: number) => void;
  remove: (lineId: string) => void;
  clear: () => void;
}

const clamp = (qty: number, max = MAX_CART_QUANTITY) => Math.max(1, Math.min(qty, max, MAX_CART_QUANTITY));

/** Guest cart persisted in localStorage. Authenticated users use the server cart instead. */
export const useGuestCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: ({ productId, variantId, quantity }, maxQuantity) =>
        set((state) => {
          const id = guestLineId(productId, variantId);
          const existing = state.items.find((i) => guestLineId(i.productId, i.variantId) === id);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i === existing ? { ...i, quantity: clamp(i.quantity + quantity, maxQuantity) } : i,
              ),
            };
          }
          return {
            items: [...state.items, { productId, variantId: variantId ?? null, quantity: clamp(quantity, maxQuantity) }],
          };
        }),
      setQuantity: (lineId, quantity) =>
        set((state) => ({
          items: state.items.map((i) =>
            guestLineId(i.productId, i.variantId) === lineId ? { ...i, quantity: clamp(quantity) } : i,
          ),
        })),
      remove: (lineId) =>
        set((state) => ({ items: state.items.filter((i) => guestLineId(i.productId, i.variantId) !== lineId) })),
      clear: () => set({ items: [] }),
    }),
    { name: STORAGE_KEYS.cart, version: 1 },
  ),
);
