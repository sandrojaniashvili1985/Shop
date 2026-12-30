import { ArrowLeft, ArrowRight, Rocket, Truck, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DELIVERY_METHODS, FREE_SHIPPING_THRESHOLD, shippingCost, type DeliveryMethodId } from '@shop/shared';
import { Button } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { deliveryWindow, getDeliveryMethod } from '../utils';
import { OptionCard } from './OptionCard';
import { StepActions, StepCard } from './StepCard';

const ICONS = { standard: Truck, express: Zap, nextday: Rocket } as const;

interface DeliveryStepProps {
  subtotal: number;
  value: DeliveryMethodId;
  onBack: () => void;
  onComplete: (method: DeliveryMethodId) => void;
}

export function DeliveryStep({ subtotal, value, onBack, onComplete }: DeliveryStepProps) {
  const [method, setMethod] = useState<DeliveryMethodId>(value);
  const freeStandard = subtotal >= FREE_SHIPPING_THRESHOLD;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    onComplete(method);
  };

  return (
    <StepCard title={t('Delivery method')} description={t('Choose how fast you’d like your order to arrive.')} icon={<Truck className="size-5" />}>
      <form onSubmit={onSubmit}>
        <div role="radiogroup" aria-label={t('Delivery method')} className="space-y-3">
          {DELIVERY_METHODS.map(({ id }) => {
            const m = getDeliveryMethod(id);
            const price = shippingCost(m.id, subtotal);
            const Icon = ICONS[m.id];
            return (
              <OptionCard key={m.id} name="delivery-method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)}>
                <span className="flex items-start justify-between gap-4">
                  <span className="flex items-start gap-3">
                    <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 sm:flex">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{m.label}</span>
                      <span className="block text-sm text-slate-500">{m.description}</span>
                      <span className="mt-1 block text-xs font-medium text-brand-700">{t('Arrives {window}', { window: deliveryWindow(m.id) })}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    {price === 0 ? (
                      <>
                        <span className="block text-sm font-bold text-emerald-600">{t('Free')}</span>
                        <span className="block text-xs text-slate-400 line-through">{formatPrice(m.price)}</span>
                      </>
                    ) : (
                      <span className="block text-sm font-bold text-slate-900">{formatPrice(price)}</span>
                    )}
                  </span>
                </span>
              </OptionCard>
            );
          })}
        </div>
        {!freeStandard && (
          <p className="mt-4 text-sm text-slate-500">
            {tx('Spend {amount} more to unlock {strong}.', { amount: formatPrice(FREE_SHIPPING_THRESHOLD - subtotal), strong: <strong className="text-slate-700">{t('free standard delivery')}</strong> })}
          </p>
        )}
        <StepActions>
          <Button variant="ghost" onClick={onBack} leftIcon={<ArrowLeft className="size-4" />}>
            {t('Back to shipping')}
          </Button>
          <Button type="submit" size="lg" rightIcon={<ArrowRight className="size-4" />}>
            {t('Continue to payment')}
          </Button>
        </StepActions>
      </form>
    </StepCard>
  );
}
