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

export default function HomePage() {
  useDocumentTitle('Thoughtfully curated essentials');
  const { data, isPending, isError, refetch } = useHome();
  const loading = isPending;

  return (
    <div className="pb-4">
      <HeroCarousel />

      <section aria-label="Why shop with us" className="container-page mt-8">
        <Reveal className="rounded-3xl border border-slate-200 bg-white px-6 py-7 sm:px-10">
          <ServicePerks />
        </Reveal>
      </section>

      {isError ? (
        <div className="container-page mt-16">
          <ErrorState
            title="We couldn’t load the storefront"
            description="Our catalog is taking a little longer than usual. Please try again in a moment."
            onRetry={() => void refetch()}
          />
        </div>
      ) : (
        <>
          <HomeSection
            id="categories"
            eyebrow="Explore"
            title="Shop by category"
            description="From everyday essentials to statement pieces — find what you’re looking for."
            viewAll={{ to: '/shop', label: 'Browse all' }}
          >
            {loading || !data ? <FeaturedCategoriesSkeleton /> : <FeaturedCategories categories={data.featuredCategories} />}
          </HomeSection>

          <HomeSection id="trending" eyebrow="Trending now" title="What everyone’s viewing" viewAll={{ to: '/shop?sort=popular' }}>
            <ProductCarousel products={data?.trending} loading={loading} ariaLabel="Trending products" />
          </HomeSection>

          <HomeSection
            id="deals"
            eyebrow="Special offers"
            title="Deals of the week"
            description="Hand-picked markdowns on our most-loved products."
            viewAll={{ to: '/deals', label: 'All deals' }}
          >
            <DealsSection products={data?.deals} loading={loading} />
          </HomeSection>

          <HomeSection id="best-sellers" eyebrow="Customer favorites" title="Best sellers" viewAll={{ to: '/shop?sort=popular' }}>
            <ProductGrid products={data?.bestSellers} loading={loading} skeletonCount={8} />
          </HomeSection>

          <section aria-label="Promotions" className="container-page mt-20 sm:mt-24">
            <PromoBanners />
          </section>

          <HomeSection id="new-arrivals" eyebrow="Just landed" title="New arrivals" viewAll={{ to: '/new-arrivals' }}>
            <ProductCarousel products={data?.newArrivals} loading={loading} ariaLabel="New arrivals" />
          </HomeSection>

          <HomeSection id="recommended" eyebrow="Picked for you" title="Recommended for you" description="Highly rated picks our customers keep coming back to.">
            <ProductCarousel products={data?.recommended} loading={loading} ariaLabel="Recommended products" />
          </HomeSection>

          <HomeSection id="brands" eyebrow="Brands we love" title="Popular brands" viewAll={{ to: '/shop', label: 'Shop all brands' }}>
            <BrandsGrid brands={data?.brands} loading={loading} />
          </HomeSection>

          {(loading || (data && data.testimonials.length > 0)) && (
            <HomeSection id="reviews" eyebrow="Loved by customers" title="What our customers say" description="Real reviews from verified shoppers.">
              {loading || !data ? <TestimonialsSkeleton /> : <Testimonials items={data.testimonials} />}
            </HomeSection>
          )}
        </>
      )}

      <section aria-label="Newsletter" className="container-page mt-20 sm:mt-24">
        <NewsletterSection />
      </section>
    </div>
  );
}
