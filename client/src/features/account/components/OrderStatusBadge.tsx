import type { OrderStatus } from '@shop/shared';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ORDER_STATUS_META } from '../orderStatus';

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <Badge tone={meta.tone} className={className}>
      <span className={cn('size-1.5 rounded-full', meta.dot)} aria-hidden />
      {meta.label}
    </Badge>
  );
}
