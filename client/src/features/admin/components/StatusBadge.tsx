import { CircleCheck, CircleX, Clock, PackageCheck, Truck, type LucideIcon } from 'lucide-react';
import { LOW_STOCK_THRESHOLD, type OrderStatus } from '@shop/shared';
import { Badge } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: Tone; color: string; icon: LucideIcon; description: string }> = {
  PENDING: { label: t('Pending'), tone: 'warning', color: '#f59e0b', icon: Clock, description: t('Order placed, awaiting processing') },
  PROCESSING: { label: t('Processing'), tone: 'info', color: '#0ea5e9', icon: PackageCheck, description: t('Being picked and packed') },
  SHIPPED: { label: t('Shipped'), tone: 'brand', color: '#6366f1', icon: Truck, description: t('Handed over to the carrier') },
  DELIVERED: { label: t('Delivered'), tone: 'success', color: '#10b981', icon: CircleCheck, description: t('Delivered to the customer') },
  CANCELLED: { label: t('Cancelled'), tone: 'danger', color: '#f43f5e', icon: CircleX, description: t('Order cancelled and items restocked') },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <Badge tone={meta.tone}>
      <Icon className="size-3.5" aria-hidden />
      {meta.label}
    </Badge>
  );
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <Badge tone="danger">{t('Out of stock')}</Badge>;
  if (stock <= LOW_STOCK_THRESHOLD) return <Badge tone="warning">{t('Low · {stock}', { stock })}</Badge>;
  return <span className="font-medium tabular-nums text-slate-700">{formatNumber(stock)}</span>;
}

export function ActiveBadge({ active, on = t('Active'), off = t('Inactive') }: { active: boolean; on?: string; off?: string }) {
  return (
    <Badge tone={active ? 'success' : 'neutral'}>
      <span className={active ? 'size-1.5 rounded-full bg-emerald-500' : 'size-1.5 rounded-full bg-slate-400'} aria-hidden />
      {active ? on : off}
    </Badge>
  );
}
