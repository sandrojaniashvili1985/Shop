import { BadgeCheck, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Review } from '@shop/shared';
import { getErrorMessage, getErrorStatus } from '@/api/client';
import { Rating } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { selectIsAuthenticated, useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { useMarkHelpful } from './hooks';

export function ReviewCard({ review }: { review: Review }) {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const navigate = useNavigate();
  const location = useLocation();
  const markHelpful = useMarkHelpful();
  const [helpfulCount, setHelpfulCount] = useState(review.helpfulCount);
  const [voted, setVoted] = useState(false);

  const onHelpful = () => {
    if (!isAuthenticated) {
      toast.info(t('Sign in to vote'), {
        description: t('You need an account to mark reviews as helpful.'),
        action: { label: t('Sign in'), onClick: () => navigate('/login', { state: { from: location.pathname } }) },
      });
      return;
    }
    markHelpful.mutate(review.id, {
      onSuccess: (res) => {
        setHelpfulCount(res.helpfulCount);
        setVoted(true);
        toast.success(t('Thanks for your feedback!'));
      },
      onError: (error) => {
        if (getErrorStatus(error) === 401) toast.info(t('Your session has expired — please sign in again.'));
        else toast.error(getErrorMessage(error));
      },
    });
  };

  return (
    <article className="animate-fade-in border-b border-slate-100 py-6 first:pt-0 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Rating value={review.rating} size="md" />
        <time dateTime={review.createdAt} className="text-xs text-slate-500">
          {formatDate(review.createdAt)}
        </time>
      </div>
      <h4 className="mt-3 font-semibold text-slate-900">{review.title}</h4>
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{review.comment}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
            {review.author.firstName.charAt(0)}
            {review.author.lastInitial}
          </span>
          <span className="text-sm font-medium text-slate-800">
            {review.author.firstName} {review.author.lastInitial}.
          </span>
          {review.isVerifiedPurchase && (
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
              <BadgeCheck className="size-4" /> {t('Verified purchase')}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onHelpful}
          disabled={voted || markHelpful.isPending}
          aria-pressed={voted}
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-default',
            voted ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50',
          )}
        >
          <ThumbsUp className={cn('size-3.5', voted && 'fill-current')} />
          {t('Helpful')}{helpfulCount > 0 && ` (${helpfulCount})`}
        </button>
      </div>
    </article>
  );
}
