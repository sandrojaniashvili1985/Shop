import { Star } from 'lucide-react';
import type { ProductDetail } from '@shop/shared';
import { Rating } from '@/components/ui';
import { pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';

export function RatingBreakdown({ average, count, breakdown }: { average: number; count: number; breakdown: ProductDetail['ratingBreakdown'] }) {
  const total = Object.values(breakdown).reduce((a, b) => a + b, 0) || count;
  return (
    <div>
      <div className="flex items-end gap-3">
        <span className="text-5xl font-bold tracking-tight text-slate-900">{average.toFixed(1)}</span>
        <div className="pb-1.5">
          <Rating value={average} size="md" />
          <p className="mt-1 text-sm text-slate-500">{t('Based on {count}', { count: pluralize(count, 'review') })}</p>
        </div>
      </div>
      <ul className="mt-6 space-y-2.5">
        {([5, 4, 3, 2, 1] as const).map((star) => {
          const n = breakdown[star] ?? 0;
          const pct = total ? Math.round((n / total) * 100) : 0;
          return (
            <li key={star} className="flex items-center gap-3 text-sm">
              <span className="flex w-8 shrink-0 items-center gap-1 font-medium text-slate-700">
                {star}
                <Star className="size-3.5 text-amber-400" fill="currentColor" strokeWidth={0} aria-hidden />
              </span>
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={t('{star} star reviews', { star })}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
              >
                <div className="h-full rounded-full bg-amber-400 transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
              <span className="w-10 shrink-0 text-right tabular-nums text-slate-500">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
