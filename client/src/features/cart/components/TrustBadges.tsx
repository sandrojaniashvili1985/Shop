import { Lock, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS } from '@shop/shared';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

const badges = [
  { icon: ShieldCheck, title: t('Secure checkout'), text: t('SSL-encrypted payments') },
  { icon: RotateCcw, title: t('Free returns'), text: t('Within {returnPolicyDays} days', { returnPolicyDays: RETURN_POLICY_DAYS }) },
  { icon: Truck, title: t('Fast delivery'), text: t('Free over {freeShippingThreshold}', { freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD) }) },
];

export function TrustBadges({ className, compact }: { className?: string; compact?: boolean }) {
  if (compact) {
    return (
      <ul className={cn('flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500', className)}>
        <li className="flex items-center gap-1.5">
          <Lock className="size-3.5" aria-hidden /> {t('Secure checkout')}
        </li>
        <li className="flex items-center gap-1.5">
          <RotateCcw className="size-3.5" aria-hidden /> {t('{returnPolicyDays}-day free returns', { returnPolicyDays: RETURN_POLICY_DAYS })}
        </li>
      </ul>
    );
  }
  return (
    <ul className={cn('grid gap-3 sm:grid-cols-3', className)}>
      {badges.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Icon className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">{title}</span>
            <span className="block text-xs text-slate-500">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
