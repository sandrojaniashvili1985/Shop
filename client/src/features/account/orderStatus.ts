import { Ban, CheckCircle2, Clock, Package, Truck, type LucideIcon } from 'lucide-react';
import type { OrderStatus } from '@shop/shared';

type Tone = 'warning' | 'info' | 'brand' | 'success' | 'danger';

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: Tone; icon: LucideIcon; dot: string; description: string }> = {
  PENDING: { label: 'Pending', tone: 'warning', icon: Clock, dot: 'bg-amber-500', description: 'We’ve received your order.' },
  PROCESSING: { label: 'Processing', tone: 'info', icon: Package, dot: 'bg-sky-500', description: 'Your order is being prepared.' },
  SHIPPED: { label: 'Shipped', tone: 'brand', icon: Truck, dot: 'bg-brand-500', description: 'Your order is on its way.' },
  DELIVERED: { label: 'Delivered', tone: 'success', icon: CheckCircle2, dot: 'bg-emerald-500', description: 'Your order has been delivered.' },
  CANCELLED: { label: 'Cancelled', tone: 'danger', icon: Ban, dot: 'bg-rose-500', description: 'This order was cancelled.' },
};
