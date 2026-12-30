import { Ban, Check } from 'lucide-react';
import type { Order, OrderStatus } from '@shop/shared';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { ORDER_STATUS_META } from '../orderStatus';

const FLOW: OrderStatus[] = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
const LABELS: Partial<Record<OrderStatus, string>> = { PENDING: t('Placed') };

export function OrderStatusTimeline({ order, className }: { order: Pick<Order, 'status' | 'createdAt' | 'updatedAt' | 'estimatedDelivery'>; className?: string }) {
  if (order.status === 'CANCELLED') {
    return (
      <ol className={cn('flex flex-col gap-4 sm:flex-row sm:items-center', className)} aria-label={t('Order status')}>
        <li className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-white">
            <Check className="size-4.5" aria-hidden />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">{t('Placed')}</span>
            <span className="block text-xs text-slate-500">{formatDate(order.createdAt)}</span>
          </span>
        </li>
        <li aria-hidden className="hidden h-0.5 flex-1 rounded bg-rose-200 sm:block" />
        <li className="flex items-center gap-3" aria-current="step">
          <span className="flex size-9 items-center justify-center rounded-full bg-rose-600 text-white">
            <Ban className="size-4.5" aria-hidden />
          </span>
          <span>
            <span className="block text-sm font-semibold text-rose-700">{t('Cancelled')}</span>
            <span className="block text-xs text-slate-500">{formatDate(order.updatedAt)}</span>
          </span>
        </li>
      </ol>
    );
  }

  const current = FLOW.indexOf(order.status);
  return (
    <ol className={cn('grid grid-cols-4', className)} aria-label={t('Order status')}>
      {FLOW.map((status, i) => {
        const done = i <= current;
        const Icon = ORDER_STATUS_META[status].icon;
        const label = LABELS[status] ?? ORDER_STATUS_META[status].label;
        const date = i === 0 ? formatDate(order.createdAt) : i === current ? formatDate(order.updatedAt) : status === 'DELIVERED' ? t('Est. {date}', { date: formatDate(order.estimatedDelivery) }) : null;
        return (
          <li key={status} className="relative flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
            {i > 0 && (
              <span
                aria-hidden
                className={cn('absolute right-1/2 top-[1.125rem] h-0.5 w-full -translate-y-1/2 transition-colors', i <= current ? 'bg-brand-600' : 'bg-slate-200')}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-9 items-center justify-center rounded-full ring-4 ring-white transition-colors',
                done ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400',
                i === current && 'shadow-lg shadow-brand-600/30',
              )}
            >
              {done && i < current ? <Check className="size-4.5" aria-hidden /> : <Icon className="size-4.5" aria-hidden />}
            </span>
            <span className={cn('mt-2.5 text-xs font-semibold sm:text-sm', done ? 'text-slate-900' : 'text-slate-400')}>
              {label}
              <span className="sr-only">{done ? ' (completed)' : ' (upcoming)'}</span>
            </span>
            {date && <span className="mt-0.5 hidden text-xs text-slate-500 sm:block">{date}</span>}
          </li>
        );
      })}
    </ol>
  );
}
