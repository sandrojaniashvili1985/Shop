import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS } from '@shop/shared';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { Reveal } from './Reveal';

const TILES = [
  {
    image: '/images/banners/promo-1.svg',
    eyebrow: t('Flash sale'),
    title: t('Deals worth unwrapping'),
    text: t('Save big on top-rated tech, fashion and home picks.'),
    cta: t('Shop deals'),
    to: '/deals',
    overlay: 'from-slate-950/80 via-slate-950/40',
    accent: 'text-amber-300',
  },
  {
    image: '/images/banners/promo-2.svg',
    eyebrow: t('Sports & outdoors'),
    title: t('Gear up for every adventure'),
    text: t('Performance essentials for the trail, the gym and the road.'),
    cta: t('Shop sports'),
    to: '/category/sports',
    overlay: 'from-sky-950/80 via-sky-950/35',
    accent: 'text-sky-200',
  },
];

export function PromoBanners() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {TILES.map((tile, i) => (
          <Reveal key={tile.to} delay={i * 100}>
            <Link to={tile.to} className="group relative isolate flex min-h-[240px] overflow-hidden rounded-3xl bg-slate-900 lg:aspect-[2/1]">
              <img
                src={tile.image}
                alt=""
                loading="lazy"
                className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className={cn('absolute inset-0 -z-10 bg-gradient-to-r to-transparent', tile.overlay)} />
              <div className="flex max-w-xs flex-col justify-center p-7 text-white sm:p-9">
                <p className={cn('text-xs font-bold uppercase tracking-[0.2em]', tile.accent)}>{tile.eyebrow}</p>
                <h3 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{tile.title}</h3>
                <p className="mt-2 text-sm text-white/75 max-sm:hidden">{tile.text}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold">
                  {tile.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>

      <Reveal>
        <Link to="/shop" className="group relative isolate flex min-h-[180px] overflow-hidden rounded-3xl bg-brand-900 sm:aspect-[4/1]">
          <img
            src="/images/banners/promo-wide.svg"
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/75 via-slate-950/30 to-transparent" />
          <div className="flex flex-col justify-center p-7 text-white sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-200">{t('Members perk')}</p>
            <h3 className="mt-2 max-w-lg text-2xl font-bold leading-tight sm:text-3xl">
              {t('Free shipping over {freeShippingThreshold} & {returnPolicyDays}-day free returns', { freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD), returnPolicyDays: RETURN_POLICY_DAYS })}
            </h3>
            <p className="mt-2 text-sm text-white/75">
              {tx('New here? Use code {span} for 10% off.', { span: <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono font-semibold text-white">WELCOME10</span> })}
            </p>
          </div>
        </Link>
      </Reveal>
    </div>
  );
}
