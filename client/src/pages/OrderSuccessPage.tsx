import { Check, CreditCard, Mail, MapPin, Package, ShoppingBag, Truck } from 'lucide-react';
import { useParams } from 'react-router';
import { getErrorStatus } from '@/api/client';
import { ButtonLink, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AddressDisplay, OrderItemsList, OrderStatusBadge, TotalsTable } from '@/features/account/components';
import { useOrder } from '@/features/account/hooks';
import { CardBrandMark } from '@/features/checkout/components/CardBrandMark';
import { getDeliveryMethod } from '@/features/checkout/utils';
import { useDocumentTitle } from '@/hooks';
import { formatDate, formatDateTime } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';

function SuccessSkeleton() {
  return (
    <div className="container-page max-w-4xl py-12 sm:py-16" aria-busy>
      <div className="flex flex-col items-center">
        <Skeleton className="size-20 rounded-full" />
        <Skeleton className="mt-6 h-9 w-72" />
        <Skeleton className="mt-3 h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="mt-12 h-28 rounded-2xl" />
      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const { data: order, isPending, isError, refetch, error } = useOrder(id);
  useDocumentTitle(order ? `Order ${order.orderNumber} confirmed` : 'Order confirmation');

  if (isPending) return <SuccessSkeleton />;
  if (isError) {
    return (
      <div className="container-page py-16">
        {getErrorStatus(error) === 404 ? (
          <EmptyState
            image="/images/banners/not-found.svg"
            title="Order not found"
            description="We couldn’t find this order. It may belong to a different account."
            action={<ButtonLink to="/account/orders">View my orders</ButtonLink>}
          />
        ) : (
          <ErrorState title="We couldn’t load your order" onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  const method = getDeliveryMethod(order.deliveryMethod);
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-emerald-50/80 via-brand-50/30 to-transparent" />
      <div className="container-page relative max-w-4xl py-12 sm:py-16">
        <header className="flex flex-col items-center text-center">
          <div className="relative">
            <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-emerald-400/40 [animation-iteration-count:2]" />
            <span className="relative flex size-20 animate-scale-in items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30">
              <Check className="size-10" strokeWidth={3} aria-hidden />
            </span>
          </div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-emerald-600">Order confirmed</p>
          <h1 className="mt-2 animate-fade-up text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Thank you{user?.firstName ? `, ${user.firstName}` : ''}!
          </h1>
          <p className="mt-3 max-w-xl animate-fade-up text-slate-600">
            Your order <strong className="font-semibold text-slate-900">{order.orderNumber}</strong> has been placed and is being
            prepared. We’ll let you know as soon as it ships.
          </p>
        </header>

        <div className="mt-10 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:grid-cols-3 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Package className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Order number</p>
              <p className="font-semibold text-slate-900">{order.orderNumber}</p>
              <p className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Truck className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Estimated delivery</p>
              <p className="font-semibold text-slate-900">{formatDate(order.estimatedDelivery)}</p>
              <p className="text-xs text-slate-500">{method.label}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Mail className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Confirmation sent to</p>
              <p className="truncate font-semibold text-slate-900" title={order.email}>
                {order.email}
              </p>
              <p className="text-xs text-slate-500">Check your inbox for details</p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid items-start gap-6 md:grid-cols-[1fr_320px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="success-items">
            <div className="mb-5 flex items-center justify-between">
              <h2 id="success-items" className="text-lg font-semibold text-slate-900">
                Items ({itemCount})
              </h2>
              <OrderStatusBadge status={order.status} />
            </div>
            <OrderItemsList items={order.items} />
            <TotalsTable totals={order} couponCode={order.couponCode} className="mt-6 border-t border-slate-100 pt-6" />
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="success-address">
              <h2 id="success-address" className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MapPin className="size-4 text-slate-400" aria-hidden /> Shipping address
              </h2>
              <AddressDisplay address={order.shippingAddress} />
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="success-payment">
              <h2 id="success-payment" className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CreditCard className="size-4 text-slate-400" aria-hidden /> Payment
              </h2>
              <p className="flex items-center gap-2 text-sm text-slate-700">
                <CardBrandMark brand={order.paymentBrand} /> {order.paymentBrand} •••• {order.paymentLast4}
              </p>
            </section>
            {order.notes && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="mb-2 text-sm font-semibold text-slate-900">Order notes</h2>
                <p className="whitespace-pre-line text-sm text-slate-600">{order.notes}</p>
              </section>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink to={`/account/orders/${order.id}`} size="lg">
            <Package className="size-4" /> View order
          </ButtonLink>
          <ButtonLink to="/shop" size="lg" variant="outline">
            <ShoppingBag className="size-4" /> Continue shopping
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
