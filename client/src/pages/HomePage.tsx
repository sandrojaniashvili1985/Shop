import { ProductCarousel } from '@/components/product/ProductCarousel';
import { ProductGrid } from '@/components/product/ProductCard';
import { ErrorState } from '@/components/ui';
import { ServicePerks } from '@/components/layout/Footer';
import { useHome } from '@/features/catalog/hooks';
import { DealsSection } from '@/features/home/DealsSection';
import { FeaturedCategories, FeaturedCategoriesSkeleton } from '@/features/home/FeaturedCategories';
import { HeroCarousel } from '@/features/home/HeroCarousel';
import { HomeSection } from '@/features/home/HomeSection';
import { NewsletterSection } from '@/features/home/NewsletterSection';
import { PromoBanners } from '@/features/home/PromoBanners';
import { Reveal } from '@/features/home/Reveal';
import { BrandsGrid, Testimonials, TestimonialsSkeleton } from '@/features/home/SocialProof';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

export default function HomePage() {
  useDocumentTitle(t('Thoughtfully curated essentials'));
  const { data, isPending, isError, refetch } = useHome();
  const loading = isPending;

  return (
    <div className="pb-4">
      <HeroCarousel />

      <section aria-label={t('Why shop with us')} className="container-page mt-8">
        <Reveal className="rounded-3xl border border-slate-200 bg-white px-6 py-7 sm:px-10">
          <ServicePerks />
        </Reveal>
      </section>

      {isError ? (
        <div className="container-page mt-16">
          <ErrorState
            title={t('We couldn’t load the storefront')}
            description={t('Our catalog is taking a little longer than usual. Please try again in a moment.')}
            onRetry={() => void refetch()}
          />
        </div>
      ) : (
        <>
          <HomeSection
            id="categories"
            eyebrow={t('Explore')}
            title={t('Shop by category')}
            description={t('From everyday essentials to statement pieces — find what you’re looking for.')}
            viewAll={{ to: '/shop', label: t('Browse all') }}
          >
            {loading || !data ? <FeaturedCategoriesSkeleton /> : <FeaturedCategories categories={data.featuredCategories} />}
          </HomeSection>

          <HomeSection id="trending" eyebrow={t('Trending now')} title={t('What everyone’s viewing')} viewAll={{ to: '/shop?sort=popular' }}>
            <ProductCarousel products={data?.trending} loading={loading} ariaLabel={t('Trending products')} />
          </HomeSection>

          <HomeSection
            id="deals"
            eyebrow={t('Special offers')}
            title={t('Deals of the week')}
            description={t('Hand-picked markdowns on our most-loved products.')}
            viewAll={{ to: '/deals', label: t('All deals') }}
          >
            <DealsSection products={data?.deals} loading={loading} />
          </HomeSection>

          <HomeSection id="best-sellers" eyebrow={t('Customer favorites')} title={t('Best sellers')} viewAll={{ to: '/shop?sort=popular' }}>
            <ProductGrid products={data?.bestSellers} loading={loading} skeletonCount={8} />
          </HomeSection>

          <section aria-label={t('Promotions')} className="container-page mt-20 sm:mt-24">
            <PromoBanners />
          </section>

          <HomeSection id="new-arrivals" eyebrow={t('Just landed')} title={t('New arrivals')} viewAll={{ to: '/new-arrivals' }}>
            <ProductCarousel products={data?.newArrivals} loading={loading} ariaLabel={t('New arrivals')} />
          </HomeSection>

          <HomeSection id="recommended" eyebrow={t('Picked for you')} title={t('Recommended for you')} description={t('Highly rated picks our customers keep coming back to.')}>
            <ProductCarousel products={data?.recommended} loading={loading} ariaLabel={t('Recommended products')} />
          </HomeSection>

          <HomeSection id="brands" eyebrow={t('Brands we love')} title={t('Popular brands')} viewAll={{ to: '/shop', label: t('Shop all brands') }}>
            <BrandsGrid brands={data?.brands} loading={loading} />
          </HomeSection>

          {(loading || (data && data.testimonials.length > 0)) && (
            <HomeSection id="reviews" eyebrow={t('Loved by customers')} title={t('What our customers say')} description={t('Real reviews from verified shoppers.')}>
              {loading || !data ? <TestimonialsSkeleton /> : <Testimonials items={data.testimonials} />}
            </HomeSection>
          )}
        </>
      )}

      <section aria-label={t('Newsletter')} className="container-page mt-20 sm:mt-24">
        <NewsletterSection />
      </section>
    </div>
  );
}
