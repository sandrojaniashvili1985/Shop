import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReviewInput } from '@shop/shared';
import { catalogApi, type ReviewSort } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import { useReviews } from '@/features/catalog/hooks';
import { t } from '@/lib/i18n';

export const REVIEW_SORT_OPTIONS: { value: ReviewSort; label: string }[] = [
  { value: 'newest', label: t('Newest') },
  { value: 'highest', label: t('Highest rated') },
  { value: 'lowest', label: t('Lowest rated') },
  { value: 'helpful', label: t('Most helpful') },
];

/** Paginated, sortable reviews for a product. Changing the sort resets to the first page. */
export function useReviewList(slug: string) {
  const [page, setPage] = useState(1);
  const [sort, setSortState] = useState<ReviewSort>('newest');
  const query = useReviews(slug, page, sort);
  return {
    ...query,
    page,
    setPage,
    sort,
    setSort: (next: ReviewSort) => {
      setSortState(next);
      setPage(1);
    },
  };
}

export function useCreateReview(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReviewInput) => catalogApi.createReview(slug, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.product(slug) }),
        queryClient.invalidateQueries({ queryKey: ['products', 'reviews', slug] }),
      ]),
  });
}

export function useMarkHelpful() {
  return useMutation({ mutationFn: (reviewId: string) => catalogApi.markHelpful(reviewId) });
}
