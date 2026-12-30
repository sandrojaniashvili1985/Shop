import { Banknote, CalendarClock, CreditCard } from 'lucide-react';
import type { Order, PaymentMethod, PaymentStatus } from '@shop/shared';
import { Badge } from '@/components/ui';
import { CardBrandMark } from '@/features/checkout/components/CardBrandMark';
import { t } from '@/lib/i18n';

export const PAYMENT_METHOD_META: Record<PaymentMethod, { label: string; description: string; icon: typeof CreditCard }> = {
  CARD: {
    label: t('Card'),
    description: t('You’ll enter your card details on Bank of Georgia’s secure page.'),
    icon: CreditCard,
  },
  INSTALLMENT: {
    label: t('Instalments'),
    description: t('Bank of Georgia instalments. Choose the number of months and confirm on the bank’s page.'),
    icon: CalendarClock,
  },
  COD: { label: t('Cash on delivery'), description: t('Pay the courier when you receive your order.'), icon: Banknote },
};

const STATUS: Record<PaymentStatus, { label: string; tone: 'warning' | 'success' | 'danger' | 'neutral' }> = {
  PENDING: { label: t('Not paid yet'), tone: 'warning' },
  PAID: { label: t('Paid'), tone: 'success' },
  FAILED: { label: t('Payment failed'), tone: 'danger' },
  REFUNDED: { label: t('Refunded'), tone: 'neutral' },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
}

export function PaymentMethodText({ order }: { order: Order }) {
  if (order.paymentMethod === 'CARD' && order.paymentLast4) {
    return (
      <span className="flex items-center gap-2">
        <CardBrandMark brand={order.paymentBrand} /> •••• {order.paymentLast4}
      </span>
    );
  }
  const { icon: Icon, label } = PAYMENT_METHOD_META[order.paymentMethod];
  return (
    <span className="flex items-center gap-2">
      <Icon className="size-4 text-slate-400" aria-hidden /> {label}
      {order.installmentMonths ? ` · ${t('{count} months', { count: order.installmentMonths })}` : ''}
    </span>
  );
}

/** Payment method and state of an order, for the customer's order pages. */
export function PaymentSummary({ order }: { order: Order }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
      <PaymentMethodText order={order} />
      {!(order.paymentMethod === 'COD' && order.status === 'CANCELLED') && <PaymentStatusBadge status={order.paymentStatus} />}
    </div>
  );
}
