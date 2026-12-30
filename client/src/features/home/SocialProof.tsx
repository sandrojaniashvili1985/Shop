import { BadgeCheck, Quote } from 'lucide-react';
import { Link } from 'react-router';
import type { Brand, Testimonial } from '@shop/shared';
import { Rating, Skeleton } from '@/components/ui';
import { formatRelative } from '@/lib/format';
import { t } from '@/lib/i18n';
import { Reveal } from './Reveal';

export function BrandsGrid({ brands, loading }: { brands?: Brand[]; loading?: boolean }) {
  if (loading || !brands) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {brands.slice(0, 18).map((b, i) => (
        <Reveal as="li" key={b.id} delay={(i % 6) * 50}>
          <Link
            to={`/shop?brands=${b.slug}`}
            className="group flex h-20 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-card"
            aria-label={t('Shop {name}', { name: b.name })}
          >
            {b.logo ? (
              <img
                src={b.logo}
                alt=""
                loading="lazy"
                className="max-h-10 w-auto max-w-full object-contain opacity-70 grayscale transition-all duration-300 group-hover:opacity-100 group-hover:grayscale-0"
              />
            ) : (
              <span className="text-sm font-bold tracking-wide text-slate-500 group-hover:text-slate-900">{b.name}</span>
            )}
          </Link>
        </Reveal>
      ))}
    </ul>
  );
}

export function TestimonialsSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-60 rounded-2xl" />
      ))}
    </div>
  );
}

export function Testimonials({ items }: { items: Testimonial[] }) {
  if (!items.length) return null;
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {items.slice(0, 6).map((item, i) => (
        <Reveal key={item.id} delay={(i % 3) * 80}>
          <figure className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-shadow hover:shadow-card-hover">
            <div className="flex items-center justify-between">
              <Rating value={item.rating} size="md" />
              <Quote className="size-6 text-brand-100" fill="currentColor" strokeWidth={0} aria-hidden />
            </div>
            <blockquote className="mt-4 flex-1">
              <p className="font-semibold text-slate-900">{item.title}</p>
              <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-slate-600">“{item.comment}”</p>
            </blockquote>
            <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-sm font-bold text-white">
                {item.author.firstName.charAt(0)}
                {item.author.lastInitial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-sm font-semibold text-slate-900">
                  {item.author.firstName} {item.author.lastInitial}.
                  {item.isVerifiedPurchase && <BadgeCheck className="size-4 text-emerald-600" aria-label={t('Verified purchase')} />}
                </p>
                <p className="text-xs text-slate-500">{formatRelative(item.createdAt)}</p>
              </div>
              <Link to={`/product/${item.product.slug}`} className="shrink-0" title={item.product.name}>
                <img src={item.product.image} alt={item.product.name} loading="lazy" className="size-12 rounded-xl bg-slate-50 object-cover ring-1 ring-slate-200" />
              </Link>
            </figcaption>
          </figure>
        </Reveal>
      ))}
    </div>
  );
}
