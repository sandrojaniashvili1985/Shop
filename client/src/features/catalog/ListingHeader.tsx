import { Clock, Search, Sparkles, Tag } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Category } from '@shop/shared';
import type { CategoryWithBreadcrumbs } from '@/api/endpoints';
import { Breadcrumbs, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { t, tx } from '@/lib/i18n';
import type { ListingMode } from './useProductFilters';

interface ListingHeaderProps {
  mode: ListingMode;
  q: string;
  category?: CategoryWithBreadcrumbs;
  categoryLoading?: boolean;
  countLabel: ReactNode;
}

const MODE_COPY: Record<Exclude<ListingMode, 'category' | 'search'>, { title: string; description: string; icon?: ReactNode; tone: string }> = {
  shop: {
    title: t('Shop all products'),
    description: t('Thoughtfully curated essentials across electronics, fashion, home, sports and beauty.'),
    tone: 'from-slate-50 to-white',
  },
  deals: {
    title: t('Deals & offers'),
    description: t('Limited-time markdowns on customer favorites. Grab them before they’re gone.'),
    icon: <Tag className="size-5" />,
    tone: 'from-rose-50 via-amber-50/60 to-white',
  },
  new: {
    title: t('New arrivals'),
    description: t('Fresh drops from the last 30 days — be the first to discover them.'),
    icon: <Sparkles className="size-5" />,
    tone: 'from-brand-50 via-violet-50/60 to-white',
  },
};

export function SubcategoryChips({ items, activeSlug }: { items: Category[]; activeSlug?: string }) {
  if (!items.length) return null;
  return (
    <div className="scrollbar-none -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {items.map((c) => (
        <Link
          key={c.id}
          to={`/category/${c.slug}`}
          className={cn(
            'flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm font-medium transition-all hover:-translate-y-0.5 hover:shadow-card',
            c.slug === activeSlug ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
          )}
        >
          {c.image ? (
            <img src={c.image} alt="" className="size-7 rounded-full bg-slate-100 object-cover" loading="lazy" />
          ) : (
            <span className="size-7 rounded-full bg-slate-100" />
          )}
          {c.name}
          {c.productCount !== undefined && <span className="text-xs text-slate-400">{c.productCount}</span>}
        </Link>
      ))}
    </div>
  );
}

export function ListingHeader({ mode, q, category, categoryLoading, countLabel }: ListingHeaderProps) {
  let title: ReactNode;
  let description: ReactNode = null;
  let icon: ReactNode = null;
  let tone = 'from-slate-50 to-white';
  const crumbs: { label: string; to?: string }[] = [{ label: t('Home'), to: '/' }];

  if (mode === 'category') {
    crumbs.push({ label: t('Shop'), to: '/shop' });
    if (category) {
      for (const b of category.breadcrumbs.filter((b) => b.slug !== category.slug)) crumbs.push({ label: b.name, to: `/category/${b.slug}` });
      crumbs.push({ label: category.name });
    }
    title = categoryLoading ? <Skeleton className="h-9 w-56" /> : category?.name;
    description = categoryLoading ? <Skeleton className="mt-1 h-4 w-80 max-w-full" /> : category?.description;
  } else if (mode === 'search') {
    crumbs.push({ label: t('Search') });
    icon = <Search className="size-5" />;
    title = q ? (
      <>
        {tx('Results for {span}', { span: <span className="text-brand-600">“{q}”</span> })}
      </>
    ) : (
      t('Search the catalog')
    );
    description = q ? t('Refine with filters to find exactly what you’re after.') : t('Type in the search bar above to find products, brands and categories.');
  } else {
    const copy = MODE_COPY[mode];
    crumbs.push({ label: mode === 'shop' ? t('Shop') : copy.title });
    title =
      mode === 'shop' && q ? (
        <>
          {tx('Results for {span}', { span: <span className="text-brand-600">“{q}”</span> })}
        </>
      ) : (
        copy.title
      );
    description = copy.description;
    icon = copy.icon ?? null;
    tone = copy.tone;
  }

  return (
    <div className={cn('border-b border-slate-100 bg-gradient-to-b', tone)}>
      <div className="container-page py-8 sm:py-10">
        <Breadcrumbs items={crumbs} />
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 animate-fade-up">
            <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {icon && (
                <span className={cn('flex size-10 items-center justify-center rounded-2xl', mode === 'deals' ? 'bg-rose-100 text-rose-600' : 'bg-brand-100 text-brand-600')}>
                  {icon}
                </span>
              )}
              {title}
            </h1>
            {description && <div className="mt-2 max-w-2xl text-slate-500">{description}</div>}
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            {mode === 'deals' && (
              <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-600 ring-1 ring-rose-200">
                <Clock className="size-3.5" /> {t('Limited time')}
              </span>
            )}
            <span aria-live="polite">{countLabel}</span>
          </div>
        </div>
        {mode === 'category' && category && <SubcategoryChips items={category.children} />}
      </div>
    </div>
  );
}
