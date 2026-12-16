import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_CART_QUANTITY } from '@shop/shared';
import { guestLineId, useGuestCartStore } from '@/stores/cartStore';
import { useGuestWishlistStore, useRecentlyViewedStore } from '@/stores/wishlistStore';

describe('guest cart store', () => {
  beforeEach(() => useGuestCartStore.setState({ items: [] }));

  it('merges repeated adds of the same product/variant into one line', () => {
    const { add } = useGuestCartStore.getState();
    add({ productId: 'p1', variantId: 'v1', quantity: 1 });
    add({ productId: 'p1', variantId: 'v1', quantity: 2 });
    add({ productId: 'p1', variantId: 'v2', quantity: 1 });
    const items = useGuestCartStore.getState().items;
    expect(items).toHaveLength(2);
    expect(items.find((i) => i.variantId === 'v1')?.quantity).toBe(3);
  });

  it('clamps quantity to available stock and the global maximum', () => {
    const { add } = useGuestCartStore.getState();
    add({ productId: 'p1', quantity: 4 }, 3);
    expect(useGuestCartStore.getState().items[0].quantity).toBe(3);
    add({ productId: 'p2', quantity: 50 });
    expect(useGuestCartStore.getState().items[1].quantity).toBe(MAX_CART_QUANTITY);
  });

  it('updates and removes lines by line id', () => {
    const { add } = useGuestCartStore.getState();
    add({ productId: 'p1', variantId: null, quantity: 1 });
    const id = guestLineId('p1', null);
    useGuestCartStore.getState().setQuantity(id, 5);
    expect(useGuestCartStore.getState().items[0].quantity).toBe(5);
    useGuestCartStore.getState().setQuantity(id, 0);
    expect(useGuestCartStore.getState().items[0].quantity).toBe(1);
    useGuestCartStore.getState().remove(id);
    expect(useGuestCartStore.getState().items).toEqual([]);
  });
});

describe('guest wishlist & recently viewed', () => {
  beforeEach(() => {
    useGuestWishlistStore.setState({ productIds: [] });
    useRecentlyViewedStore.setState({ productIds: [] });
  });

  it('toggles products and reports whether it was added', () => {
    const { toggle } = useGuestWishlistStore.getState();
    expect(toggle('a')).toBe(true);
    expect(useGuestWishlistStore.getState().productIds).toEqual(['a']);
    expect(useGuestWishlistStore.getState().toggle('a')).toBe(false);
    expect(useGuestWishlistStore.getState().productIds).toEqual([]);
  });

  it('keeps recently viewed unique, most recent first and capped', () => {
    const { push } = useRecentlyViewedStore.getState();
    for (let i = 0; i < 15; i++) push(`p${i}`);
    push('p10');
    const ids = useRecentlyViewedStore.getState().productIds;
    expect(ids[0]).toBe('p10');
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
