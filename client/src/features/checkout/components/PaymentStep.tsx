import { ArrowLeft, ArrowRight, CreditCard } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { PaymentMethod } from '@shop/shared';
import { Button, ErrorState, Skeleton } from '@/components/ui';
import { FormAlert } from '@/features/auth/components';
import { PAYMENT_METHOD_META } from '@/features/payments/PaymentSummary';
import { t } from '@/lib/i18n';
import { usePaymentOptions } from '../useCheckout';
import { OptionCard } from './OptionCard';
import { StepActions, StepCard } from './StepCard';

interface PaymentStepProps {
  value: PaymentMethod | null;
  error?: string | null;
  onBack: () => void;
  onComplete: (method: PaymentMethod) => void;
}

export function PaymentStep({ value, error, onBack, onComplete }: PaymentStepProps) {
  const options = usePaymentOptions();
  const [picked, setPicked] = useState<PaymentMethod | null>(value);
  const methods = options.data?.methods ?? [];
  const method = picked && methods.includes(picked) ? picked : (methods[0] ?? null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (method) onComplete(method);
  };

  return (
    <StepCard title={t('Payment')} description={t('Choose how you’d like to pay.')} icon={<CreditCard className="size-5" />}>
      <form onSubmit={onSubmit}>
        {error && (
          <FormAlert title={t('Payment failed')} className="mb-6">
            {error}
          </FormAlert>
        )}
        {options.isPending ? (
          <div className="space-y-3" aria-busy>
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : options.isError ? (
          <ErrorState title={t('We couldn’t load the payment methods')} onRetry={() => void options.refetch()} />
        ) : methods.length === 0 ? (
          <FormAlert title={t('Ordering online is not available right now')}>
            <Link to="/contact" className="underline">
              {t('Contact us')}
            </Link>
          </FormAlert>
        ) : (
          <div role="radiogroup" aria-label={t('Payment method')} className="space-y-3">
            {methods.map((id) => {
              const { label, description, icon: Icon } = PAYMENT_METHOD_META[id];
              return (
                <OptionCard key={id} name="payment-method" value={id} checked={method === id} onChange={() => setPicked(id)}>
                  <span className="flex items-start gap-3">
                    <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 sm:flex">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{label}</span>
                      <span className="block text-sm text-slate-500">{description}</span>
                    </span>
                  </span>
                </OptionCard>
              );
            })}
          </div>
        )}

        <StepActions>
          <Button variant="ghost" onClick={onBack} leftIcon={<ArrowLeft className="size-4" />}>
            {t('Back to delivery')}
          </Button>
          <Button type="submit" size="lg" disabled={!method} rightIcon={<ArrowRight className="size-4" />}>
            {t('Review order')}
          </Button>
        </StepActions>
      </form>
    </StepCard>
  );
}
