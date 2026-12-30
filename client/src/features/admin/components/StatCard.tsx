import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  /** Percent change vs the previous period (e.g. 12.5 = +12.5%). */
  change?: number;
  hint?: ReactNode;
  accent?: 'brand' | 'emerald' | 'amber' | 'sky';
}

const accents = {
  brand: 'bg-brand-50 text-brand-600 ring-brand-100',
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  sky: 'bg-sky-50 text-sky-600 ring-sky-100',
};

export function StatCard({ label, value, icon, change, hint, accent = 'brand' }: StatCardProps) {
  const direction = change === undefined ? null : change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition-shadow hover:shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={cn('flex size-9 items-center justify-center rounded-xl ring-1 ring-inset', accents[accent])} aria-hidden>
          {icon}
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-[1.7rem]">{value}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {direction && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums',
              direction === 'up' && 'bg-emerald-50 text-emerald-700',
              direction === 'down' && 'bg-rose-50 text-rose-700',
              direction === 'flat' && 'bg-slate-100 text-slate-600',
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            <span className="sr-only">{direction === 'up' ? t('Up') : direction === 'down' ? t('Down') : t('No change')}</span>
            {formatNumber(Math.abs(change!))}%
          </span>
        )}
        {hint && <span className="text-slate-500">{hint}</span>}
      </div>
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <Skeleton className="h-4 w-24 rounded-md" />
        <Skeleton className="size-9 rounded-xl" />
      </div>
      <Skeleton className="mt-3 h-8 w-32 rounded-lg" />
      <Skeleton className="mt-3 h-4 w-28 rounded-md" />
    </div>
  );
}
