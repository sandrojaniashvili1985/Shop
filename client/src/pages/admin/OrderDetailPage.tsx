import { AlertTriangle, Check, CreditCard, ExternalLink, Mail, MapPin, ShoppingBag, StickyNote, Truck, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { DELIVERY_METHODS, ORDER_STATUSES, type Order, type OrderStatus } from '@shop/shared';
import { getErrorStatus } from '@/api/client';
import { Button, ButtonLink, ConfirmDialog, EmptyState, ErrorState, Select, Skeleton } from '@/components/ui';
import { AdminCard, InitialsAvatar, KeyValue, PageHeader, Thumb } from '@/features/admin/components/AdminUI';
import { ORDER_STATUS_META, OrderStatusBadge } from '@/features/admin/components/StatusBadge';
import { useAdminOrder, useUpdateOrderStatus } from '@/features/admin/hooks';
import { customerName, initials } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatPrice, pluralize } from '@/lib/format';

const FLOW: OrderStatus[] = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

function StatusTimeline({ order }: { order: Order }) {
  const cancelled = order.status === 'CANCELLED';
  const steps: { status: OrderStatus; label: string; date?: string; note?: string }[] = cancelled
    ? [
        { status: 'PENDING', label: 'Order placed', date: formatDateTime(order.createdAt) },
        { status: 'CANCELLED', label: 'Cancelled', date: formatDateTime(order.updatedAt), note: 'Items were returned to stock.' },
      ]
    : FLOW.map((status) => ({
        status,
        label: status === 'PENDING' ? 'Order placed' : ORDER_STATUS_META[status].label,
        date:
          status === 'PENDING'
            ? formatDateTime(order.createdAt)
            : status === order.status
              ? formatDateTime(order.updatedAt)
              : undefined,
        note:
          status === 'DELIVERED' && order.status !== 'DELIVERED'
            ? `Estimated by ${formatDate(order.estimatedDelivery)}`
            : ORDER_STATUS_META[status].description,
      }));
  const currentIndex = cancelled ? 1 : FLOW.indexOf(order.status);

  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const done = i <= currentIndex;
        const current = i === currentIndex;
        const Icon = ORDER_STATUS_META[step.status].icon;
        const isCancelStep = step.status === 'CANCELLED';
        return (
          <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cn('absolute left-4 top-9 -ml-px h-[calc(100%-2.25rem)] w-0.5 rounded-full', i < currentIndex ? 'bg-brand-500' : 'bg-slate-200')}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white',
                isCancelStep ? 'bg-rose-500 text-white' : done ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400',
              )}
            >
              {done && !current && !isCancelStep ? <Check className="size-4" /> : <Icon className="size-4" />}
            </span>
            <div className="min-w-0 pt-1">
              <p className={cn('text-sm font-semibold', done ? 'text-slate-900' : 'text-slate-400')}>
                {step.label}
                {current && <span className="sr-only"> (current status)</span>}
              </p>
              {step.date && <p className="text-xs text-slate-500">{step.date}</p>}
              {step.note && <p className={cn('mt-0.5 text-xs', done ? 'text-slate-500' : 'text-slate-400')}>{step.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StatusChanger({ order }: { order: Order }) {
  const update = useUpdateOrderStatus();
  const [next, setNext] = useState<OrderStatus>(order.status);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const changed = next !== order.status;
  const cancelling = next === 'CANCELLED' && order.status !== 'CANCELLED';

  const submit = () => update.mutate({ id: order.id, status: next }, { onSuccess: () => setConfirmCancel(false) });

  return (
    <AdminCard title="Update status">
      <div className="space-y-3">
        <Select
          label="Order status"
          value={next}
          onChange={(e) => setNext(e.target.value as OrderStatus)}
          options={ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_META[s].label }))}
        />
        {cancelling && (
          <p className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800 ring-1 ring-inset ring-amber-200">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            Cancelling restocks all items in this order. The customer will see the order as cancelled.
          </p>
        )}
        <Button
          fullWidth
          variant={cancelling ? 'danger' : 'primary'}
          disabled={!changed}
          loading={update.isPending && !confirmCancel}
          onClick={() => (cancelling ? setConfirmCancel(true) : submit())}
        >
          {cancelling ? 'Cancel order' : 'Update status'}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={submit}
        loading={update.isPending}
        title={`Cancel order ${order.orderNumber}?`}
        confirmLabel="Cancel order"
        message="All items will be returned to stock and the order will be marked as cancelled. This can’t be undone automatically."
      />
    </AdminCard>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading order">
      <Skeleton className="mb-3 h-4 w-20 rounded" />
      <Skeleton className="mb-8 h-8 w-64 rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading, error, refetch } = useAdminOrder(id);
  useDocumentTitle(order ? `Order ${order.orderNumber} · Admin` : 'Order · Admin');

  if (isLoading) return <DetailSkeleton />;
  if (!order) {
    if (getErrorStatus(error) === 404)
      return (
        <EmptyState
          icon={<ShoppingBag className="size-7" />}
          title="Order not found"
          description="This order doesn’t exist or may have been removed."
          action={<ButtonLink to="/admin/orders">Back to orders</ButtonLink>}
        />
      );
    return <ErrorState title="Couldn’t load order" onRetry={() => refetch()} />;
  }

  const delivery = DELIVERY_METHODS.find((d) => d.id === order.deliveryMethod);
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);
  const address = order.shippingAddress;
  const name = customerName(order);

  return (
    <>
      <PageHeader
        back={{ to: '/admin/orders', label: 'Orders' }}
        title={`Order ${order.orderNumber}`}
        meta={<OrderStatusBadge status={order.status} />}
        description={`Placed ${formatDateTime(order.createdAt)} · ${pluralize(itemCount, 'item')} · ${formatPrice(order.total)}`}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AdminCard title="Items" description={pluralize(itemCount, 'item')} bodyClassName="p-0 sm:p-0">
            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                  <Thumb src={item.image} className="size-14 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    {item.productId ? (
                      <Link to={`/admin/products/${item.productId}`} className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-brand-600">
                        {item.name}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 text-sm font-semibold text-slate-900">{item.name}</p>
                    )}
                    {item.variantLabel && <p className="mt-0.5 text-xs text-slate-500">{item.variantLabel}</p>}
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {item.quantity} × {formatPrice(item.unitPrice)}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-slate-900">{formatPrice(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-0.5 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
              <KeyValue label="Subtotal">{formatPrice(order.subtotal)}</KeyValue>
              {order.discount > 0 && (
                <KeyValue label={order.couponCode ? `Discount (${order.couponCode})` : 'Discount'}>
                  <span className="text-emerald-600">−{formatPrice(order.discount)}</span>
                </KeyValue>
              )}
              <KeyValue label={`Shipping · ${delivery?.label ?? order.deliveryMethod}`}>
                {order.shipping === 0 ? <span className="text-emerald-600">Free</span> : formatPrice(order.shipping)}
              </KeyValue>
              <KeyValue label="Tax">{formatPrice(order.tax)}</KeyValue>
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3">
                <dt className="text-sm font-semibold text-slate-900">Total</dt>
                <dd className="text-lg font-bold tabular-nums text-slate-900">{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </AdminCard>

          <AdminCard title="Timeline">
            <StatusTimeline order={order} />
          </AdminCard>
        </div>

        <div className="space-y-6">
          <StatusChanger key={`${order.id}-${order.status}`} order={order} />

          <AdminCard title={<span className="flex items-center gap-2"><User className="size-4 text-slate-400" aria-hidden /> Customer</span>}>
            <div className="flex items-center gap-3">
              <InitialsAvatar text={initials(order.customer?.firstName ?? name.split(' ')[0], order.customer?.lastName ?? name.split(' ')[1])} seed={order.customer?.id ?? order.email} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
                <a href={`mailto:${order.email}`} className="flex items-center gap-1 truncate text-sm text-brand-600 hover:underline">
                  <Mail className="size-3.5 shrink-0" aria-hidden /> {order.email}
                </a>
              </div>
            </div>
            {order.customer && (
              <Link
                to={`/admin/users?q=${encodeURIComponent(order.customer.email)}`}
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                View customer <ExternalLink className="size-3.5" aria-hidden />
              </Link>
            )}
          </AdminCard>

          <AdminCard title={<span className="flex items-center gap-2"><MapPin className="size-4 text-slate-400" aria-hidden /> Shipping address</span>}>
            <address className="text-sm not-italic leading-relaxed text-slate-700">
              <span className="font-semibold text-slate-900">{address.fullName}</span>
              <br />
              {address.line1}
              {address.line2 && (
                <>
                  <br />
                  {address.line2}
                </>
              )}
              <br />
              {address.city}, {address.state} {address.postalCode}
              <br />
              {address.country}
              <br />
              <span className="text-slate-500">{address.phone}</span>
            </address>
          </AdminCard>

          <AdminCard title={<span className="flex items-center gap-2"><CreditCard className="size-4 text-slate-400" aria-hidden /> Payment & delivery</span>}>
            <dl>
              <KeyValue label="Card">
                {order.paymentBrand} •••• {order.paymentLast4}
              </KeyValue>
              <KeyValue label="Amount">{formatPrice(order.total)}</KeyValue>
              <KeyValue label="Delivery">{delivery?.label ?? order.deliveryMethod}</KeyValue>
              <KeyValue label={<span className="inline-flex items-center gap-1"><Truck className="size-3.5" aria-hidden /> Est. delivery</span>}>
                {formatDate(order.estimatedDelivery)}
              </KeyValue>
            </dl>
          </AdminCard>

          <AdminCard title={<span className="flex items-center gap-2"><StickyNote className="size-4 text-slate-400" aria-hidden /> Notes</span>}>
            {order.notes ? (
              <p className="whitespace-pre-line text-sm text-slate-700">{order.notes}</p>
            ) : (
              <p className="text-sm text-slate-400">No notes from the customer.</p>
            )}
          </AdminCard>
        </div>
      </div>
    </>
  );
}
