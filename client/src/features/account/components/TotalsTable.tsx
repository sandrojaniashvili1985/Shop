import { Tag } from 'lucide-react';
import type { OrderTotals } from '@shop/shared';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

interface TotalsTableProps {
  totals: OrderTotals;
  couponCode?: string | null;
  /** Labels shipping & tax as estimates (cart page). */
  estimated?: boolean;
  shippingLabel?: string;
  className?: string;
}

export function TotalsTable({ totals, couponCode, estimated, shippingLabel, className }: TotalsTableProps) {
  const rows = [
    { label: t('Subtotal'), value: formatPrice(totals.subtotal) },
    ...(totals.discount > 0
      ? [
          {
            label: (
              <span className="flex items-center gap-1.5">
                {t('Discount')}
                {couponCode && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <Tag className="size-3" aria-hidden /> {couponCode}
                  </span>
                )}
              </span>
            ),
            value: `−${formatPrice(totals.discount)}`,
            className: 'text-emerald-600',
          },
        ]
      : []),
    {
      label: shippingLabel ?? (estimated ? t('Estimated shipping') : t('Shipping')),
      value: totals.shipping === 0 ? t('Free') : formatPrice(totals.shipping),
      className: totals.shipping === 0 ? 'text-emerald-600 font-semibold' : undefined,
    },
    ...(totals.tax > 0 ? [{ label: estimated ? t('Estimated tax') : t('Tax'), value: formatPrice(totals.tax) }] : []),
  ];

  return (
    <dl className={cn('space-y-3 text-sm', className)}>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <dt className="text-slate-600">{row.label}</dt>
          <dd className={cn('font-medium text-slate-900 tabular-nums', row.className)}>{row.value}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 border-t border-slate-200 pt-4">
        <dt className="text-base font-semibold text-slate-900">{t('Total')}</dt>
        <dd className="text-xl font-bold tracking-tight text-slate-900 tabular-nums">{formatPrice(totals.total)}</dd>
      </div>
    </dl>
  );
}
