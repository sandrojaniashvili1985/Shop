import { BadgeCheck, Eye, EyeOff, MessageSquare, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminReviewRow } from '@shop/shared';
import { Badge, Button, ConfirmDialog, ErrorState, Rating, Skeleton } from '@/components/ui';
import { PageHeader, SegmentedControl } from '@/features/admin/components/AdminUI';
import { TableEmpty, TableFooter } from '@/features/admin/components/DataTable';
import { ListToolbar, SearchInput } from '@/features/admin/components/ListToolbar';
import { useAdminReviews, useDeleteReview, useListParams, useModerateReview } from '@/features/admin/hooks';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';

type StatusTab = 'all' | 'pending' | 'approved';
const TABS: { value: StatusTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
];

function ReviewItem({
  review,
  onModerate,
  onDelete,
  busy,
}: {
  review: AdminReviewRow;
  onModerate: (approve: boolean) => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const long = review.comment.length > 220;
  return (
    <li className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:px-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Rating value={review.rating} size="sm" />
          <Badge tone={review.isApproved ? 'success' : 'warning'}>{review.isApproved ? 'Approved' : 'Pending'}</Badge>
          {review.isVerifiedPurchase && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <BadgeCheck className="size-3.5" aria-hidden /> Verified purchase
            </span>
          )}
        </div>
        <h3 className="mt-2 font-semibold text-slate-900">{review.title}</h3>
        <p className={cn('mt-1 whitespace-pre-line text-sm text-slate-600', !expanded && 'line-clamp-3')}>{review.comment}</p>
        {long && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 text-xs font-semibold text-brand-600 hover:underline"
            aria-expanded={expanded}
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>
            on{' '}
            <Link to={`/admin/products/${review.product.id}`} className="font-medium text-slate-700 hover:text-brand-600">
              {review.product.name}
            </Link>
          </span>
          <span aria-hidden>·</span>
          <a href={`mailto:${review.user.email}`} className="hover:text-brand-600">
            {review.user.email}
          </a>
          <span aria-hidden>·</span>
          <time dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
          {review.helpfulCount > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>{review.helpfulCount} found helpful</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 gap-2 sm:flex-col sm:items-stretch">
        {review.isApproved ? (
          <Button variant="outline" size="sm" leftIcon={<EyeOff className="size-4" />} onClick={() => onModerate(false)} disabled={busy}>
            Hide
          </Button>
        ) : (
          <Button size="sm" leftIcon={<Eye className="size-4" />} onClick={() => onModerate(true)} disabled={busy}>
            Approve
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          leftIcon={<Trash2 className="size-4" />}
          onClick={onDelete}
          disabled={busy}
        >
          Delete
        </Button>
      </div>
    </li>
  );
}

export default function ReviewsPage() {
  useDocumentTitle('Reviews · Admin');
  const list = useListParams(['status'] as const);
  const status = (TABS.some((t) => t.value === list.filters.status) ? list.filters.status : 'all') as StatusTab;
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useAdminReviews({ ...list.params, status });
  const moderate = useModerateReview();
  const deleteReview = useDeleteReview();
  const [toDelete, setToDelete] = useState<AdminReviewRow | null>(null);

  const busyId = moderate.isPending ? moderate.variables?.id : undefined;

  return (
    <>
      <PageHeader title="Reviews" description="Moderate what customers see on product pages. Only approved reviews count towards ratings." />

      <ListToolbar className="sm:justify-between">
        <SegmentedControl
          label="Filter reviews by status"
          value={status}
          onChange={(v) => list.setFilter('status', v === 'all' ? '' : v)}
          options={TABS.map((t) => ({ ...t, count: t.value === status ? data?.total : undefined }))}
        />
        <SearchInput value={list.q} onChange={list.setQ} placeholder="Search reviews…" label="Search reviews" />
      </ListToolbar>

      {error && !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)]">
          {isLoading || !data ? (
            <ul className="divide-y divide-slate-100" aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <li key={i} className="space-y-3 px-6 py-5">
                  <Skeleton className="h-4 w-40 rounded" />
                  <Skeleton className="h-4 w-1/2 rounded" />
                  <Skeleton className="h-3 w-full rounded" />
                  <Skeleton className="h-3 w-2/3 rounded" />
                </li>
              ))}
            </ul>
          ) : data.items.length === 0 ? (
            <TableEmpty
              icon={<MessageSquare className="size-5" />}
              title={status === 'pending' ? 'No reviews waiting for moderation' : 'No reviews found'}
              description={status === 'pending' ? 'You’re all caught up.' : 'Customer reviews will appear here.'}
            />
          ) : (
            <ul className={cn('divide-y divide-slate-100 transition-opacity', isFetching && isPlaceholderData && 'opacity-60')}>
              {data.items.map((review) => (
                <ReviewItem
                  key={review.id}
                  review={review}
                  busy={busyId === review.id}
                  onModerate={(approve) => moderate.mutate({ id: review.id, isApproved: approve })}
                  onDelete={() => setToDelete(review)}
                />
              ))}
            </ul>
          )}
          {data && (
            <TableFooter page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={list.setPage} noun="reviews" />
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete review?"
        confirmLabel="Delete review"
        loading={deleteReview.isPending}
        onConfirm={() => toDelete && deleteReview.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
        message={
          <p>
            The review <span className="font-semibold text-slate-900">“{toDelete?.title}”</span> by {toDelete?.user.email} will be permanently deleted
            and the product rating recalculated.
          </p>
        }
      />
    </>
  );
}
