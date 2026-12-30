import { Ban, CheckCircle2, Clock, Package, Truck, type LucideIcon } from 'lucide-react';
import type { OrderStatus } from '@shop/shared';
import { t } from '@/lib/i18n';

type Tone = 'warning' | 'info' | 'brand' | 'success' | 'danger';

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: Tone; icon: LucideIcon; dot: string; description: string }> = {
  PENDING: { label: t('Pending'), tone: 'warning', icon: Clock, dot: 'bg-amber-500', description: t('We’ve received your order.') },
  PROCESSING: { label: t('Processing'), tone: 'info', icon: Package, dot: 'bg-sky-500', description: t('Your order is being prepared.') },
  SHIPPED: { label: t('Shipped'), tone: 'brand', icon: Truck, dot: 'bg-brand-500', description: t('Your order is on its way.') },
  DELIVERED: { label: t('Delivered'), tone: 'success', icon: CheckCircle2, dot: 'bg-emerald-500', description: t('Your order has been delivered.') },
  CANCELLED: { label: t('Cancelled'), tone: 'danger', icon: Ban, dot: 'bg-rose-500', description: t('This order was cancelled.') },
};
