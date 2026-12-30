import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { ProductDetail } from '@shop/shared';
import { useCartActions } from '@/features/cart/hooks';
import { useToggleWishlist } from '@/features/wishlist/hooks';
import { t } from '@/lib/i18n';
import { useVariantSelection } from './useVariantSelection';

const MISSING_OPTION: Record<string, string> = {
  color: t('Please select a color to continue.'),
  size: t('Please select a size to continue.'),
  'color+size': t('Please select a color and a size to continue.'),
};

/** All purchase-related state for the product page (variant, quantity, cart & wishlist actions). */
export function useProductPurchase(product: ProductDetail) {
  const selection = useVariantSelection(product);
  const { add, isAdding } = useCartActions();
  const wishlist = useToggleWishlist();
  const navigate = useNavigate();
  const [rawQuantity, setQuantity] = useState(1);
  const [attempted, setAttempted] = useState(false);
  const [pendingAction, setPendingAction] = useState<'cart' | 'buy' | null>(null);

  const quantity = Math.min(rawQuantity, selection.maxQuantity);
  const outOfStock = selection.stock <= 0;
  const selectionError =
    attempted && !selection.isComplete ? MISSING_OPTION[selection.missing.join('+')] : null;

  const submit = async (action: 'cart' | 'buy') => {
    setAttempted(true);
    if (!selection.isComplete || outOfStock) return false;
    setPendingAction(action);
    try {
      await add({ product, variant: selection.selectedVariant, quantity });
      if (action === 'buy') navigate('/checkout');
      return true;
    } catch {
      return false;
    } finally {
      setPendingAction(null);
    }
  };

  return {
    selection,
    quantity,
    setQuantity,
    outOfStock,
    selectionError,
    isAdding: isAdding && pendingAction === 'cart',
    isBuying: isAdding && pendingAction === 'buy',
    busy: isAdding,
    addToCart: () => submit('cart'),
    buyNow: () => submit('buy'),
    isSaved: wishlist.isSaved(product.id),
    toggleWishlist: () => wishlist.toggle(product),
  };
}

export type ProductPurchase = ReturnType<typeof useProductPurchase>;
