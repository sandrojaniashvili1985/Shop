import { useQueryClient } from '@tanstack/react-query';
import { Lock, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { computeOrderTotals, type CheckoutInput, type InstallmentPlan } from '@shop/shared';
import { getErrorMessage, getErrorStatus, getFieldErrors } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Breadcrumbs, ButtonLink, EmptyState, ErrorState, PageLoader, Skeleton } from '@/components/ui';
import { useCart } from '@/features/cart/hooks';
import { useCoupon } from '@/features/cart/useCoupon';
import { CheckoutSummary, MobileCheckoutSummary } from '@/features/checkout/components/CheckoutSummary';
import { DeliveryStep } from '@/features/checkout/components/DeliveryStep';
import { PaymentStep } from '@/features/checkout/components/PaymentStep';
import { ReviewStep } from '@/features/checkout/components/ReviewStep';
import { ShippingStep } from '@/features/checkout/components/ShippingStep';
import { StepIndicator } from '@/features/checkout/components/StepIndicator';
import { completeCheckout, rememberPendingOrder } from '@/features/checkout/complete';
import { useCheckoutFlow, usePaymentOptions, usePlaceOrder } from '@/features/checkout/useCheckout';
import { getDeliveryMethod } from '@/features/checkout/utils';
import { pickInstallmentPlan } from '@/features/payments/bogCalculator';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

type StepErrors = { shipping?: string; payment?: string; review?: string };

export default function CheckoutPage() {
  useDocumentTitle(t('Checkout'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lines, subtotal, isLoading, isError, refetch } = useCart();
  const coupon = useCoupon(subtotal);
  const flow = useCheckoutFlow();
  const placeOrder = usePlaceOrder();
  const paymentOptions = usePaymentOptions();
  const [choosingPlan, setChoosingPlan] = useState(false);
  /** The browser is on its way to the bank's page. */
  const [leaving, setLeaving] = useState(false);
  const [errors, setErrors] = useState<StepErrors>({});
  const stepRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const { draft, step, stepIndex } = flow;
  const totals = computeOrderTotals({ subtotal, discount: coupon.discount, deliveryMethod: draft.deliveryMethod });
  const shippingLabel = flow.completed.delivery ? t('Shipping · {label}', { label: getDeliveryMethod(draft.deliveryMethod).label }) : t('Estimated shipping');

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const top = (stepRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 120;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    stepRef.current?.querySelector<HTMLElement>('[data-step-heading]')?.focus({ preventScroll: true });
  }, [stepIndex]);

  const onPlaceOrder = async () => {
    const { paymentMethod } = draft;
    if (!paymentMethod || !draft.address) return;
    setErrors({});
    let installment: InstallmentPlan | null = null;
    if (paymentMethod === 'INSTALLMENT') {
      setChoosingPlan(true);
      try {
        const clientId = paymentOptions.data?.installmentClientId;
        if (!clientId) throw new Error(t('This payment method is not available'));
        installment = await pickInstallmentPlan(clientId, totals.total);
      } catch (error) {
        setErrors({ payment: getErrorMessage(error) });
        flow.goTo('payment');
        return;
      } finally {
        setChoosingPlan(false);
      }
      if (!installment) return;
    }
    const input: CheckoutInput = {
      items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity })),
      shippingAddress: draft.address,
      deliveryMethod: draft.deliveryMethod,
      paymentMethod,
      installment,
      couponCode: coupon.coupon?.code ?? '',
      email: draft.email,
      notes: draft.notes.trim(),
    };
    try {
      const order = await placeOrder.mutateAsync(input);
      rememberPendingOrder(order.id);
      if (order.redirectUrl) {
        setLeaving(true);
        window.location.assign(order.redirectUrl);
        return;
      }
      flow.finish();
      completeCheckout(order);
      navigate(`/order/success/${order.id}?token=${order.accessToken}`, { replace: true });
      void queryClient.invalidateQueries({ queryKey: qk.cart });
    } catch (error) {
      const status = getErrorStatus(error);
      const message = getErrorMessage(error);
      if (status === 409) {
        toast.error(t('Some items are no longer available'), { description: message });
        void queryClient.invalidateQueries({ queryKey: qk.cart });
        setErrors({ review: t('{message} We’ve refreshed your cart — please review your items and try again.', { message }) });
        flow.goTo('review');
        return;
      }
      const details = getFieldErrors(error);
      const keys = Object.keys(details ?? {});
      const first = (prefix: string) => {
        const key = keys.find((k) => k === prefix || k.startsWith(`${prefix}.`));
        return key ? details?.[key]?.[0] : undefined;
      };
      if (first('couponCode')) {
        coupon.remove();
        setErrors({ review: t('{couponCode} The coupon has been removed — please review your new total.', { couponCode: first('couponCode')! }) });
      } else if (first('paymentMethod') || first('installment')) {
        void paymentOptions.refetch();
        setErrors({ payment: first('paymentMethod') ?? first('installment') });
        flow.goTo('payment');
      } else if (first('shippingAddress') || first('email')) {
        setErrors({ shipping: first('shippingAddress') ?? first('email') });
        flow.goTo('shipping');
      } else {
        setErrors({ review: message });
      }
    }
  };

  const header = (
    <div className="mb-8">
      <Breadcrumbs items={[{ label: t('Cart'), to: '/cart' }, { label: t('Checkout') }]} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t('Checkout')}</h1>
        <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <Lock className="size-3.5" aria-hidden /> {t('Secure checkout')}
        </span>
      </div>
    </div>
  );

  if (leaving || (lines.length === 0 && (placeOrder.isPending || placeOrder.isSuccess))) return <PageLoader />;

  if (isLoading) {
    return (
      <div className="container-page py-8 sm:py-12">
        {header}
        <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-[480px] rounded-2xl" />
          </div>
          <Skeleton className="hidden h-96 rounded-2xl lg:block" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container-page py-8 sm:py-12">
        {header}
        <ErrorState title={t('We couldn’t load your cart')} onRetry={refetch} />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="container-page py-8 sm:py-12">
        {header}
        <EmptyState
          className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/50"
          image="/images/banners/empty-cart.svg"
          title={t('Your cart is empty')}
          description={t('Add a few products to your cart before checking out.')}
          action={
            <ButtonLink to="/shop" size="lg">
              <ShoppingBag className="size-4" /> {t('Start shopping')}
            </ButtonLink>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-12">
      {header}
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_420px] xl:gap-12">
        <div className="min-w-0 space-y-6">
          <StepIndicator current={stepIndex} maxReachable={flow.maxIndex} onSelect={flow.goTo} />
          <MobileCheckoutSummary lines={lines} totals={totals} couponCode={coupon.coupon?.code} shippingLabel={shippingLabel} />

          <div ref={stepRef} key={step}>
            {step === 'shipping' && (
              <ShippingStep
                draft={draft}
                error={errors.shipping}
                onComplete={({ email, address, addressId }) => {
                  setErrors({});
                  flow.updateDraft({ email, address, addressId });
                  flow.goTo('delivery');
                }}
              />
            )}
            {step === 'delivery' && (
              <DeliveryStep
                subtotal={subtotal}
                value={draft.deliveryMethod}
                onBack={() => flow.goTo('shipping')}
                onComplete={(deliveryMethod) => {
                  flow.updateDraft({ deliveryMethod, deliveryConfirmed: true });
                  flow.goTo('payment');
                }}
              />
            )}
            {step === 'payment' && (
              <PaymentStep
                value={draft.paymentMethod}
                error={errors.payment}
                onBack={() => flow.goTo('delivery')}
                onComplete={(paymentMethod) => {
                  setErrors({});
                  flow.updateDraft({ paymentMethod });
                  flow.goTo('review');
                }}
              />
            )}
            {step === 'review' && draft.paymentMethod && (
              <ReviewStep
                draft={draft}
                paymentMethod={draft.paymentMethod}
                lines={lines}
                totals={totals}
                coupon={coupon}
                error={errors.review}
                placing={placeOrder.isPending || choosingPlan}
                onEdit={flow.goTo}
                onNotesChange={(notes) => flow.updateDraft({ notes })}
                onPlaceOrder={onPlaceOrder}
              />
            )}
          </div>
        </div>

        <CheckoutSummary lines={lines} totals={totals} couponCode={coupon.coupon?.code} shippingLabel={shippingLabel} />
      </div>
    </div>
  );
}
