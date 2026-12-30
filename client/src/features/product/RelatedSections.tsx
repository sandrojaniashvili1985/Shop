import { useEffect, useMemo } from 'react';
import { ProductCarousel } from '@/components/product/ProductCarousel';
import { SectionHeader } from '@/components/ui';
import { useProductsByIds, useRelatedProducts } from '@/features/catalog/hooks';
import { t } from '@/lib/i18n';
import { useRecentlyViewedStore } from '@/stores/wishlistStore';

export function RelatedProducts({ slug }: { slug: string }) {
  const { data, isPending, isError } = useRelatedProducts(slug);
  if (isError || (!isPending && !data?.length)) return null;
  return (
    <section aria-label={t('Related products')} className="mt-20">
      <SectionHeader eyebrow={t('You may also like')} title={t('Related products')} />
      <ProductCarousel products={data} loading={isPending} ariaLabel={t('Related products')} />
    </section>
  );
}

/** Records the current product as viewed and lists the shopper's other recently viewed products. */
export function RecentlyViewed({ productId }: { productId: string }) {
  const push = useRecentlyViewedStore((s) => s.push);
  const allIds = useRecentlyViewedStore((s) => s.productIds);

  useEffect(() => {
    push(productId);
  }, [productId, push]);

  const ids = useMemo(() => allIds.filter((id) => id !== productId).slice(0, 10), [allIds, productId]);
  const { data, isPending } = useProductsByIds(ids);

  if (!ids.length || (!isPending && !data?.length)) return null;
  return (
    <section aria-label={t('Recently viewed')} className="mt-20">
      <SectionHeader eyebrow={t('Pick up where you left off')} title={t('Recently viewed')} />
      <ProductCarousel products={data} loading={isPending} ariaLabel={t('Recently viewed products')} />
    </section>
  );
}
