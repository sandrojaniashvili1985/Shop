import { ArrowLeft, ClipboardCheck, Lock, Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { CartLine, OrderTotals, PaymentInput } from '@shop/shared';
import { Button, Textarea } from '@/components/ui';
import { AddressDisplay, TotalsTable } from '@/features/account/components';
import { FormAlert } from '@/features/auth/components';
import { CouponForm } from '@/features/cart/components/CouponForm';
import type { CouponState } from '@/features/cart/useCoupon';
import { formatPrice } from '@/lib/format';
import type { CheckoutDraft, CheckoutStepId } from '../draft';
import { deliveryWindow, detectCardBrand, getDeliveryMethod, last4 } from '../utils';
import { CardBrandMark } from './CardBrandMark';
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
          aria-label={`Edit ${title.toLowerCase()}`}
        >
          <Pencil className="size-3.5" aria-hidden /> Edit
        </button>
      </div>
      {children}
    </div>
  );
}

interface ReviewStepProps {
  draft: CheckoutDraft;
  payment: PaymentInput;
  lines: CartLine[];
  totals: OrderTotals;
  coupon: CouponState;
  error?: string | null;
  placing: boolean;
  onEdit: (step: CheckoutStepId) => void;
  onNotesChange: (notes: string) => void;
  onPlaceOrder: () => void;
}

export function ReviewStep({ draft, payment, lines, totals, coupon, error, placing, onEdit, onNotesChange, onPlaceOrder }: ReviewStepProps) {
  const method = getDeliveryMethod(draft.deliveryMethod);
  const brand = detectCardBrand(payment.cardNumber);

  return (
    <StepCard title="Review your order" description="Please double-check everything before placing your order." icon={<ClipboardCheck className="size-5" />}>
      {error && <FormAlert className="mb-6">{error}</FormAlert>}

      <div className="grid gap-4 md:grid-cols-3">
        <ReviewSection title="Ship to" onEdit={() => onEdit('shipping')}>
          {draft.address && <AddressDisplay address={draft.address} />}
          <p className="mt-2 truncate text-sm text-slate-500" title={draft.email}>
            {draft.email}
          </p>
        </ReviewSection>
        <ReviewSection title="Delivery" onEdit={() => onEdit('delivery')}>
          <p className="text-sm font-semibold text-slate-900">{method.label}</p>
          <p className="text-sm text-slate-600">{totals.shipping === 0 ? 'Free' : formatPrice(totals.shipping)}</p>
          <p className="mt-2 text-xs font-medium text-brand-700">Arrives {deliveryWindow(method.id)}</p>
        </ReviewSection>
        <ReviewSection title="Payment" onEdit={() => onEdit('payment')}>
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CardBrandMark brand={brand} /> •••• {last4(payment.cardNumber)}
          </p>
          <p className="mt-1.5 text-sm text-slate-600">{payment.cardName}</p>
          <p className="text-sm text-slate-500">Expires {payment.expiry}</p>
        </ReviewSection>
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Items</h3>
          <Link to="/cart" className="text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            Edit cart
          </Link>
        </div>
        <CheckoutLines lines={lines} className="rounded-2xl border border-slate-200 p-4 sm:p-5" />
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="space-y-6">
          <Textarea
            id="order-notes"
            label="Order notes (optional)"
            placeholder="Delivery instructions, gift message…"
            rows={4}
            maxLength={NOTES_MAX}
            value={draft.notes}
            onChange={(e) => onNotesChange(e.target.value)}
            hint={`${draft.notes.length}/${NOTES_MAX} characters`}
          />
          <CouponForm state={coupon} hint={false} />
        </div>
        <div className="rounded-2xl bg-slate-50 p-5">
          <TotalsTable totals={totals} couponCode={coupon.coupon?.code} shippingLabel={`Shipping · ${method.label}`} />
        </div>
      </div>

      <StepActions>
        <Button variant="ghost" onClick={() => onEdit('payment')} leftIcon={<ArrowLeft className="size-4" />}>
          Back to payment
        </Button>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <Button size="lg" onClick={onPlaceOrder} loading={placing} disabled={coupon.isValidating} leftIcon={<Lock className="size-4" />}>
            Place order · {formatPrice(totals.total)}
          </Button>
          <p className="text-center text-xs text-slate-500 sm:text-right">
            By placing your order you agree to our{' '}
            <Link to="/about" className="underline hover:text-slate-700">
              terms of sale
            </Link>
            .
          </p>
        </div>
      </StepActions>
    </StepCard>
  );
}
