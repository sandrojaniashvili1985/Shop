import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@/lib/constants';

interface WishlistState {
  productIds: string[];
  toggle: (productId: string) => boolean;
  remove: (productId: string) => void;
  clear: () => void;
}

/** Guest wishlist persisted in localStorage. Authenticated users use the server wishlist. */
export const useGuestWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      productIds: [],
      toggle: (productId) => {
        const exists = get().productIds.includes(productId);
        set({ productIds: exists ? get().productIds.filter((id) => id !== productId) : [productId, ...get().productIds] });
        return !exists;
      },
      remove: (productId) => set({ productIds: get().productIds.filter((id) => id !== productId) }),
      clear: () => set({ productIds: [] }),
    }),
    { name: STORAGE_KEYS.wishlist, version: 1 },
  ),
);

const MAX_RECENT = 12;

interface RecentlyViewedState {
  productIds: string[];
  push: (productId: string) => void;
}

export const useRecentlyViewedStore = create<RecentlyViewedState>()(
  persist(
    (set) => ({
      productIds: [],
      push: (productId) =>
        set((s) => ({ productIds: [productId, ...s.productIds.filter((id) => id !== productId)].slice(0, MAX_RECENT) })),
    }),
    { name: STORAGE_KEYS.recentlyViewed, version: 1 },
  ),
);
