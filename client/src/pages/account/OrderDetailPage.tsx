import { ArrowLeft, CreditCard, MapPin, RotateCcw, ShoppingCart, Truck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { getErrorStatus } from '@/api/client';
import { Button, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AddressDisplay, OrderItemsList, OrderStatusBadge, OrderStatusTimeline, TotalsTable } from '@/features/account/components';
import { ORDER_STATUS_META } from '@/features/account/orderStatus';
import { useBuyAgain, useCancelOrder, useOrder } from '@/features/account/hooks';
import { PaymentSummary } from '@/features/payments/PaymentSummary';
import { getDeliveryMethod } from '@/features/checkout/utils';
import { useDocumentTitle } from '@/hooks';
import { formatDate, formatDateTime, pluralize } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-6';

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-32 rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order, isPending, isError, error, refetch } = useOrder(id);
  const cancel = useCancelOrder();
  const buyAgain = useBuyAgain();
  const [confirmCancel, setConfirmCancel] = useState(false);
  useDocumentTitle(order ? t('Order {orderNumber}', { orderNumber: order.orderNumber }) : t('Order details'));

  const back = (
    <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
      <ArrowLeft className="size-4" /> {t('All orders')}
    </Link>
  );

  if (isPending) return <DetailSkeleton />;
  if (isError) {
    return (
      <div className="space-y-6">
        {back}
        {getErrorStatus(error) === 404 ? (
          <EmptyState
            icon={<XCircle className="size-7" />}
            title={t('Order not found')}
            description={t('This order doesn’t exist or belongs to another account.')}
          />
        ) : (
          <ErrorState title={t('We couldn’t load this order')} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  // Orders that are already paid are cancelled by the shop, which also returns the money.
  const cancellable = (order.status === 'PENDING' || order.status === 'PROCESSING') && order.paymentStatus !== 'PAID';
  const method = getDeliveryMethod(order.deliveryMethod);
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="space-y-6">
      {back}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t('Order {orderNumber}', { orderNumber: order.orderNumber })}</h2>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {t('Placed {createdAt} · {count}', { createdAt: formatDateTime(order.createdAt), count: pluralize(itemCount, 'item') })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            leftIcon={<ShoppingCart className="size-4" />}
            loading={buyAgain.isPending}
            onClick={() => buyAgain.mutate(order)}
          >
            {t('Buy again')}
          </Button>
          {cancellable && (
            <Button variant="ghost" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" leftIcon={<XCircle className="size-4" />} onClick={() => setConfirmCancel(true)}>
              {t('Cancel order')}
            </Button>
          )}
        </div>
      </div>

      <section className={card} aria-labelledby="order-status-heading">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h3 id="order-status-heading" className="text-base font-semibold text-slate-900">
            {t('Order status')}
          </h3>
          <p className="text-sm text-slate-500">{ORDER_STATUS_META[order.status].description}</p>
        </div>
        <OrderStatusTimeline order={order} />
        {order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && (
          <p className="mt-6 flex items-center gap-2 rounded-xl bg-brand-50/60 px-4 py-3 text-sm text-brand-900">
            <Truck className="size-4 shrink-0 text-brand-600" aria-hidden />
            {tx('Estimated delivery: {strong}', { strong: <strong className="font-semibold">{formatDate(order.estimatedDelivery)}</strong> })}
          </p>
        )}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <section className={card} aria-labelledby="order-items-heading">
          <h3 id="order-items-heading" className="mb-5 text-base font-semibold text-slate-900">
            {t('Items')}
          </h3>
          <OrderItemsList items={order.items} />
          <TotalsTable
            totals={order}
            couponCode={order.couponCode}
            shippingLabel={t('Shipping · {label}', { label: method.label })}
            className="mt-6 border-t border-slate-100 pt-6"
          />
        </section>

        <div className="space-y-6">
          <section className={card} aria-labelledby="order-address-heading">
            <h3 id="order-address-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MapPin className="size-4 text-slate-400" aria-hidden /> {t('Shipping address')}
            </h3>
            <AddressDisplay address={order.shippingAddress} />
            <p className="mt-3 text-sm text-slate-500">{order.email}</p>
          </section>
          <section className={card} aria-labelledby="order-payment-heading">
            <h3 id="order-payment-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CreditCard className="size-4 text-slate-400" aria-hidden /> {t('Payment')}
            </h3>
            <PaymentSummary order={order} />
            {order.paymentUrl && (
              <a href={order.paymentUrl} className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:underline">
                {t('Continue payment')}
              </a>
            )}
          </section>
          <section className={card} aria-labelledby="order-delivery-heading">
            <h3 id="order-delivery-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Truck className="size-4 text-slate-400" aria-hidden /> {t('Delivery')}
            </h3>
            <p className="text-sm font-medium text-slate-900">{method.label}</p>
            <p className="text-sm text-slate-500">{method.description}</p>
          </section>
          {order.notes && (
            <section className={card}>
              <h3 className="mb-2 text-sm font-semibold text-slate-900">{t('Order notes')}</h3>
              <p className="whitespace-pre-line text-sm text-slate-600">{order.notes}</p>
            </section>
          )}
          <p className="flex items-start gap-2 px-1 text-xs text-slate-500">
            <RotateCcw className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {tx('Need help with this order? {link}', { link: <Link to="/contact" className="font-semibold text-brand-600 hover:underline">{t('Contact support')}</Link> })}
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => cancel.mutate(order.id, { onSuccess: () => setConfirmCancel(false) })}
        loading={cancel.isPending}
        title={t('Cancel this order?')}
        message={
          <>
            {tx('Order {strong} will be cancelled. This can’t be undone.', { strong: <strong className="text-slate-900">{order.orderNumber}</strong> })}
          </>
        }
        confirmLabel={t('Cancel order')}
      />
    </div>
  );
}
