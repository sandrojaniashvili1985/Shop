import { ShoppingBag } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import type { ProductDetail } from '@shop/shared';
import { Button, Price } from '@/components/ui';
import { cn } from '@/lib/cn';
import { variantLabel } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { ProductPurchase } from './useProductPurchase';

/** Bottom bar on small screens that appears once the main add-to-cart controls scroll out of view. */
export function StickyAddToCart({ product, purchase, targetRef }: { product: ProductDetail; purchase: ProductPurchase; targetRef: RefObject<HTMLElement | null> }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = targetRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [targetRef]);

  const { selection, outOfStock } = purchase;
  const label = variantLabel(selection.selectedVariant);

  const onAdd = () => {
    if (!selection.isComplete) document.getElementById('purchase-options')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    void purchase.addToCart();
  };

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(15_23_42/0.2)] backdrop-blur transition-transform duration-300 lg:hidden',
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full',
      )}
      aria-hidden={!visible}
      inert={!visible}
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <img src={product.images[0]?.url ?? product.image} alt="" className="size-12 shrink-0 rounded-xl bg-slate-50 object-cover ring-1 ring-slate-200" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
          <div className="flex items-center gap-2">
            <Price price={product.price} compareAtPrice={product.compareAtPrice} size="sm" />
            {label && <span className="truncate text-xs text-slate-500">· {label}</span>}
          </div>
        </div>
        <Button onClick={onAdd} loading={purchase.isAdding} disabled={outOfStock || purchase.busy} leftIcon={<ShoppingBag className="size-4" />}>
          {outOfStock ? t('Sold out') : selection.isComplete ? t('Add') : t('Select options')}
        </Button>
      </div>
    </div>
  );
}
