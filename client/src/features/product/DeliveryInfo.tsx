import { Lock, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS } from '@shop/shared';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { deliveryEstimates } from './delivery';

export function DeliveryInfo({ price }: { price: number }) {
  const methods = useMemo(() => deliveryEstimates(), []);
  const qualifies = price >= FREE_SHIPPING_THRESHOLD;

  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200">
      <div className="p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Truck className="size-4.5 text-brand-600" /> {t('Delivery')}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {qualifies
            ? t('This item qualifies for free standard shipping.')
            : t('Free standard shipping on orders over {freeShippingThreshold}.', { freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD) })}
        </p>
        <ul className="mt-3 space-y-2">
          {methods.map((m) => {
            const free = m.id === 'standard' && qualifies;
            return (
              <li key={m.id} className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-slate-800">{m.label}</p>
                  <p className="text-xs text-slate-500">
                    {tx('Arrives {span}', { span: <span className="font-medium text-slate-700">{m.window}</span> })}
                  </p>
                </div>
                <span className={free ? 'font-semibold text-emerald-600' : 'font-medium text-slate-700'}>
                  {free ? t('Free') : formatPrice(m.price)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex gap-3 p-5">
        <RotateCcw className="mt-0.5 size-4.5 shrink-0 text-brand-600" />
        <div>
          <p className="text-sm font-semibold text-slate-900">{t('{returnPolicyDays}-day free returns', { returnPolicyDays: RETURN_POLICY_DAYS })}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {tx('Changed your mind? Return unused items within {returnPolicyDays} days for a full refund. {link}', { returnPolicyDays: RETURN_POLICY_DAYS, link: <Link to="/about#returns" className="font-medium text-brand-600 hover:underline">
              {t('Return policy')}
            </Link> })}
          </p>
        </div>
      </div>
      <div className="flex gap-3 bg-slate-50 p-5">
        <Lock className="mt-0.5 size-4.5 shrink-0 text-emerald-600" />
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            {t('Secure checkout')} <ShieldCheck className="size-4 text-emerald-600" />
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{t('256-bit SSL encryption. We never store your full card details.')}</p>
        </div>
      </div>
    </div>
  );
}
