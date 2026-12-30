import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import type { Category } from '@shop/shared';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import { Reveal } from './Reveal';

export function FeaturedCategoriesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />
      ))}
    </div>
  );
}

export function FeaturedCategories({ categories }: { categories: Category[] }) {
  const subcategories = categories.flatMap((c) => c.children).slice(0, 16);
  return (
    <div>
      <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
        {categories.map((c, i) => (
          <Reveal key={c.id} delay={i * 70} className={i === 0 ? 'max-md:col-span-2' : undefined}>
            <Link
              to={`/category/${c.slug}`}
              className={cn(
                'group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200/60 transition-shadow duration-300 hover:shadow-card-hover',
                i === 0 && 'max-md:aspect-[16/10]',
              )}
            >
              {c.image && (
                <img
                  src={c.image}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
              <div className="relative flex items-end justify-between gap-2 p-4 text-white sm:p-5">
                <div>
                  <h3 className="text-lg font-semibold leading-tight">{c.name}</h3>
                  {c.productCount !== undefined && <p className="mt-0.5 text-xs text-white/75">{t('{productCount} products', { productCount: c.productCount })}</p>}
                </div>
                <span className="flex size-9 shrink-0 translate-y-1 items-center justify-center rounded-full bg-white text-slate-900 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                  <ArrowUpRight className="size-4" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>

      {subcategories.length > 0 && (
        <Reveal delay={200} className="mt-8">
          <p className="mb-3 text-sm font-semibold text-slate-900">{t('Popular right now')}</p>
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {subcategories.map((s) => (
              <Link
                key={s.id}
                to={`/category/${s.slug}`}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-900 hover:shadow-card"
              >
                {s.name}
                {s.productCount !== undefined && <span className="ml-1.5 text-xs text-slate-400">{s.productCount}</span>}
              </Link>
            ))}
          </div>
        </Reveal>
      )}
    </div>
  );
}
