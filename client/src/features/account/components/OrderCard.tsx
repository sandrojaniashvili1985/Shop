import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import type { Order } from '@shop/shared';
import { ProductImage } from '@/components/product/ProductCard';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDate, formatPrice, pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { OrderStatusBadge } from './OrderStatusBadge';

const MAX_THUMBS = 4;

export function OrderCard({ order, className }: { order: Order; className?: string }) {
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);
  const extra = order.items.length - MAX_THUMBS;
  return (
    <article className={cn('group rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-card', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-slate-100 px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <div>
            <p className="text-xs text-slate-500">{t('Order')}</p>
            <p className="font-semibold text-slate-900">{order.orderNumber}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t('Placed')}</p>
            <p className="font-medium text-slate-700">{formatDate(order.createdAt)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t('Total')}</p>
            <p className="font-semibold text-slate-900 tabular-nums">{formatPrice(order.total)}</p>
          </div>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <div className="flex items-center justify-between gap-4 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex -space-x-3">
            {order.items.slice(0, MAX_THUMBS).map((item) => (
              <div key={item.id} className="size-12 overflow-hidden rounded-xl bg-slate-50 ring-2 ring-white sm:size-14">
                <ProductImage src={item.image} alt={item.name} className="size-full object-cover" />
              </div>
            ))}
            {extra > 0 && (
              <div className="flex size-12 items-center justify-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-600 ring-2 ring-white sm:size-14">
                +{extra}
              </div>
            )}
          </div>
          <p className="hidden truncate text-sm text-slate-500 sm:block">
            {pluralize(itemCount, 'item')}
            {order.status === 'DELIVERED' || order.status === 'CANCELLED' ? '' : t(' · Est. delivery {estimatedDelivery}', { estimatedDelivery: formatDate(order.estimatedDelivery) })}
          </p>
        </div>
        <Link
          to={`/account/orders/${order.id}`}
          className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
          aria-label={t('View details for order {orderNumber}', { orderNumber: order.orderNumber })}
        >
          {t('View details')} <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}

export function OrderCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200" aria-hidden>
      <div className="flex justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex gap-6">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-20" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="flex items-center justify-between px-5 py-4">
        <div className="flex gap-2">
          <Skeleton className="size-14 rounded-xl" />
          <Skeleton className="size-14 rounded-xl" />
        </div>
        <Skeleton className="h-5 w-24" />
      </div>
    </div>
  );
}
