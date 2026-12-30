import { ArrowLeft, ClipboardCheck, Lock, Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { CartLine, OrderTotals, PaymentMethod } from '@shop/shared';
import { Button, Textarea } from '@/components/ui';
import { AddressDisplay, TotalsTable } from '@/features/account/components';
import { FormAlert } from '@/features/auth/components';
import { CouponForm } from '@/features/cart/components/CouponForm';
import type { CouponState } from '@/features/cart/useCoupon';
import { PAYMENT_METHOD_META } from '@/features/payments/PaymentSummary';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import type { CheckoutDraft, CheckoutStepId } from '../draft';
import { deliveryWindow, getDeliveryMethod } from '../utils';
import { CheckoutLines } from './CheckoutSummary';
import { StepActions, StepCard } from './StepCard';

const NOTES_MAX = 500;

function ReviewSection({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
          aria-label={t('Edit {name}', { name: title })}
        >
          <Pencil className="size-3.5" aria-hidden /> {t('Edit')}
        </button>
      </div>
      {children}
    </div>
  );
}

interface ReviewStepProps {
  draft: CheckoutDraft;
  paymentMethod: PaymentMethod;
  lines: CartLine[];
  totals: OrderTotals;
  coupon: CouponState;
  error?: string | null;
  placing: boolean;
  onEdit: (step: CheckoutStepId) => void;
  onNotesChange: (notes: string) => void;
  onPlaceOrder: () => void;
}

export function ReviewStep({ draft, paymentMethod, lines, totals, coupon, error, placing, onEdit, onNotesChange, onPlaceOrder }: ReviewStepProps) {
  const method = getDeliveryMethod(draft.deliveryMethod);
  const payment = PAYMENT_METHOD_META[paymentMethod];

  return (
    <StepCard title={t('Review your order')} description={t('Please double-check everything before placing your order.')} icon={<ClipboardCheck className="size-5" />}>
      {error && <FormAlert className="mb-6">{error}</FormAlert>}

      <div className="grid gap-4 md:grid-cols-3">
        <ReviewSection title={t('Ship to')} onEdit={() => onEdit('shipping')}>
          {draft.address && <AddressDisplay address={draft.address} />}
          <p className="mt-2 truncate text-sm text-slate-500" title={draft.email}>
            {draft.email}
          </p>
        </ReviewSection>
        <ReviewSection title={t('Delivery')} onEdit={() => onEdit('delivery')}>
          <p className="text-sm font-semibold text-slate-900">{method.label}</p>
          <p className="text-sm text-slate-600">{totals.shipping === 0 ? t('Free') : formatPrice(totals.shipping)}</p>
          <p className="mt-2 text-xs font-medium text-brand-700">{t('Arrives {window}', { window: deliveryWindow(method.id) })}</p>
        </ReviewSection>
        <ReviewSection title={t('Payment')} onEdit={() => onEdit('payment')}>
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <payment.icon className="size-4 text-slate-500" aria-hidden /> {payment.label}
          </p>
          <p className="mt-1.5 text-sm text-slate-600">{payment.description}</p>
        </ReviewSection>
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">{t('Items')}</h3>
          <Link to="/cart" className="text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            {t('Edit cart')}
          </Link>
        </div>
        <CheckoutLines lines={lines} className="rounded-2xl border border-slate-200 p-4 sm:p-5" />
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="space-y-6">
          <Textarea
            id="order-notes"
            label={t('Order notes (optional)')}
            placeholder={t('Delivery instructions, gift message…')}
            rows={4}
            maxLength={NOTES_MAX}
            value={draft.notes}
            onChange={(e) => onNotesChange(e.target.value)}
            hint={t('{notes}/{notesMax} characters', { notes: draft.notes.length, notesMax: NOTES_MAX })}
          />
          <CouponForm state={coupon} hint={false} />
        </div>
        <div className="rounded-2xl bg-slate-50 p-5">
          <TotalsTable totals={totals} couponCode={coupon.coupon?.code} shippingLabel={t('Shipping · {label}', { label: method.label })} />
        </div>
      </div>

      <StepActions>
        <Button variant="ghost" onClick={() => onEdit('payment')} leftIcon={<ArrowLeft className="size-4" />}>
          {t('Back to payment')}
        </Button>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <Button size="lg" onClick={onPlaceOrder} loading={placing} disabled={coupon.isValidating} leftIcon={<Lock className="size-4" />}>
            {paymentMethod === 'CARD' ? t('Continue to payment') : paymentMethod === 'INSTALLMENT' ? t('Choose instalments') : t('Place order')} · {formatPrice(totals.total)}
          </Button>
          <p className="text-center text-xs text-slate-500 sm:text-right">
            {tx('By placing your order you agree to our {link}.', { link: <Link to="/about" className="underline hover:text-slate-700">
              {t('terms of sale')}
            </Link> })}
          </p>
        </div>
      </StepActions>
    </StepCard>
  );
}
