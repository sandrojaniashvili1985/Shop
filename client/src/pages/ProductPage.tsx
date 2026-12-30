import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import type { ProductDetail } from '@shop/shared';
import { getErrorStatus } from '@/api/client';
import { Breadcrumbs, ButtonLink, EmptyState, ErrorState } from '@/components/ui';
import { useProduct } from '@/features/catalog/hooks';
import { ProductDetailsTabs, type ProductTabId } from '@/features/product/ProductDetailsTabs';
import { ProductGallery } from '@/features/product/ProductGallery';
import { ProductPageSkeleton } from '@/features/product/ProductPageSkeleton';
import { PurchasePanel } from '@/features/product/PurchasePanel';
import { RecentlyViewed, RelatedProducts } from '@/features/product/RelatedSections';
import { StickyAddToCart } from '@/features/product/StickyAddToCart';
import { useProductPurchase } from '@/features/product/useProductPurchase';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

function ProductView({ product }: { product: ProductDetail }) {
  const location = useLocation();
  const purchase = useProductPurchase(product);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [tabs, setTabs] = useState<{ tab: ProductTabId; key: number; scroll: boolean }>(() => ({
    tab: location.hash === '#reviews' ? 'reviews' : 'description',
    key: 0,
    scroll: location.hash === '#reviews',
  }));

  useEffect(() => {
    if (!tabs.scroll) return;
    const id = requestAnimationFrame(() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [tabs]);

  const showReviews = () => setTabs((t) => ({ tab: 'reviews', key: t.key + 1, scroll: true }));

  const crumbs = [
    { label: t('Home'), to: '/' },
    ...product.breadcrumbs.map((b) => ({ label: b.name, to: `/category/${b.slug}` })),
    { label: product.name },
  ];

  return (
    <div className="container-page pb-28 pt-6 sm:pt-8 lg:pb-8">
      <Breadcrumbs items={crumbs} />

      <div className="mt-6 grid gap-10 lg:mt-8 lg:grid-cols-2 lg:gap-14 xl:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <ProductGallery images={product.images} name={product.name} discountPercent={product.discountPercent} isNew={product.isNew} />
        </div>
        <div className="animate-fade-up">
          <PurchasePanel product={product} purchase={purchase} onReviewsClick={showReviews} actionsRef={actionsRef} />
        </div>
      </div>

      <section aria-label={t('Product details')} className="mt-16 sm:mt-20">
        <ProductDetailsTabs product={product} activeTab={tabs.tab} tabsKey={tabs.key} />
      </section>

      <RelatedProducts slug={product.slug} />
      <RecentlyViewed productId={product.id} />

      <StickyAddToCart product={product} purchase={purchase} targetRef={actionsRef} />
    </div>
  );
}

export default function ProductPage() {
  const { slug } = useParams();
  const { data: product, isPending, isError, error, refetch } = useProduct(slug);
  const notFound = isError && getErrorStatus(error) === 404;
  useDocumentTitle(product?.name ?? (notFound ? t('Product not found') : undefined));

  if (isPending) return <ProductPageSkeleton />;

  if (notFound || !product) {
    if (!notFound && isError) {
      return (
        <div className="container-page py-16">
          <ErrorState title={t('We couldn’t load this product')} onRetry={() => void refetch()} />
        </div>
      );
    }
    return (
      <div className="container-page">
        <EmptyState
          className="py-24"
          image="/images/banners/not-found.svg"
          title={t('Product not found')}
          description={t('This product may have been discontinued or the link is incorrect. Explore similar items in our shop.')}
          action={
            <>
              <ButtonLink to="/shop">{t('Continue shopping')}</ButtonLink>
              <ButtonLink to="/" variant="outline">
                {t('Back to home')}
              </ButtonLink>
            </>
          }
        />
      </div>
    );
  }

  return <ProductView key={product.id} product={product} />;
}
