import { MessageSquarePlus, PenLine } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import type { ProductDetail } from '@shop/shared';
import type { ReviewSort } from '@/api/endpoints';
import { Button, EmptyState, ErrorState, Pagination, Select, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { REVIEW_SORT_OPTIONS, useReviewList } from './hooks';
import { RatingBreakdown } from './RatingBreakdown';
import { ReviewCard } from './ReviewCard';
import { ReviewForm } from './ReviewForm';

function ReviewListSkeleton() {
  return (
    <div className="space-y-8" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      ))}
    </div>
  );
}

export function ReviewsSection({ product }: { product: ProductDetail }) {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  const [formOpen, setFormOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const reviews = useReviewList(product.slug);
  const { data } = reviews;

  const changePage = (page: number) => {
    reviews.setPage(page);
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const writeCta =
    status === 'authenticated' ? (
      <Button variant="outline" fullWidth leftIcon={<PenLine className="size-4" />} onClick={() => setFormOpen(true)} disabled={formOpen}>
        {t('Write a review')}
      </Button>
    ) : status === 'guest' ? (
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
        <Link to="/login" state={{ from: `${location.pathname}#reviews` }} className="font-semibold text-brand-600 hover:underline">
          {t('Sign in to write a review')}
        </Link>
        <p className="mt-1 text-xs text-slate-500">{t('Share your experience to help other shoppers decide.')}</p>
      </div>
    ) : null;

  return (
    <div id="reviews" className="scroll-mt-28 grid gap-10 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-14">
      <aside className="space-y-6">
        <RatingBreakdown average={product.ratingAvg} count={product.reviewCount} breakdown={product.ratingBreakdown} />
        {writeCta}
      </aside>

      <div ref={listRef} className="min-w-0 scroll-mt-28">
        {formOpen && (
          <div className="mb-8">
            <ReviewForm slug={product.slug} onDone={() => setFormOpen(false)} onCancel={() => setFormOpen(false)} />
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-900">
            {data ? pluralize(data.total, 'review') : t('Reviews')}
          </h3>
          <Select
            aria-label={t('Sort reviews')}
            value={reviews.sort}
            onChange={(e) => reviews.setSort(e.target.value as ReviewSort)}
            options={REVIEW_SORT_OPTIONS}
            wrapperClassName="w-48"
            className="h-10"
          />
        </div>

        {reviews.isPending ? (
          <ReviewListSkeleton />
        ) : reviews.isError && !data ? (
          <ErrorState title={t('Couldn’t load reviews')} onRetry={() => void reviews.refetch()} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            className="py-10"
            icon={<MessageSquarePlus className="size-7" />}
            title={t('No reviews yet')}
            description={t('Be the first to share what you think about this product.')}
          />
        ) : (
          <>
            <div className={cn('transition-opacity', reviews.isPlaceholderData && 'opacity-50')}>
              {data.items.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
            <Pagination className="mt-6" page={data.page} pages={data.pages} onChange={changePage} />
          </>
        )}
      </div>
    </div>
  );
}
