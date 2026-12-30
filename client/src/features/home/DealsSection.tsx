import { ArrowRight, Timer } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import type { ProductSummary } from '@shop/shared';
import { ProductCard, ProductCardSkeleton } from '@/components/product/ProductCard';
import { buttonClasses } from '@/components/ui';
import { t } from '@/lib/i18n';
import { Reveal } from './Reveal';
import { endOfWeek, useCountdown } from './useCountdown';

function Countdown() {
  const target = useMemo(() => endOfWeek(), []);
  const { days, hours, minutes, seconds } = useCountdown(target);
  const units = [
    { label: t('Days'), value: days },
    { label: t('Hrs'), value: hours },
    { label: t('Min'), value: minutes },
    { label: t('Sec'), value: seconds },
  ];
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
        <Timer className="size-4" /> {t('Ends in')}
      </p>
      <div className="mt-2 flex gap-2" role="timer" aria-label={t('Offer ends in {days} days, {hours} hours and {minutes} minutes', { days, hours, minutes })}>
        {units.map((u) => (
          <div key={u.label} className="flex w-14 flex-col items-center rounded-xl bg-white/10 py-2 ring-1 ring-white/15 backdrop-blur">
            <span className="text-xl font-bold tabular-nums text-white" aria-hidden>
              {String(u.value).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-white/60" aria-hidden>
              {u.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DealsSection({ products, loading }: { products?: ProductSummary[]; loading?: boolean }) {
  const items = products?.slice(0, 6) ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-4">
      <Reveal className="lg:row-span-2">
        <div className="relative isolate flex h-full min-h-[340px] flex-col justify-between overflow-hidden rounded-3xl bg-slate-900 p-7 text-white">
          <img src="/images/banners/promo-1.svg" alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover opacity-80" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/70 via-slate-950/40 to-slate-950/80" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">{t('Weekly deals')}</p>
            <h3 className="mt-3 text-3xl font-bold leading-tight">{t('Up to 40% off bestsellers')}</h3>
            <p className="mt-3 text-sm text-white/75">{t('Fresh markdowns every Monday. Once they’re gone, they’re gone.')}</p>
          </div>
          <div className="mt-8 space-y-6">
            <Countdown />
            <Link to="/deals" className={buttonClasses('primary', 'md', 'bg-amber-400 text-slate-950 shadow-none hover:bg-amber-300')}>
              {t('Shop all deals')} <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </Reveal>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:col-span-3">
        {loading || !products
          ? Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)
          : items.map((p, i) => (
              <Reveal key={p.id} delay={i * 60}>
                <ProductCard product={p} />
              </Reveal>
            ))}
      </div>
    </div>
  );
}
