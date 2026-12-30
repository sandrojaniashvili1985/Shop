import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import type { Category } from '@shop/shared';
import { Skeleton } from '@/components/ui';
import { useCategories } from '@/features/catalog/hooks';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';

/** Desktop "Categories" trigger with a two-pane mega menu driven entirely by the category tree from the API. */
export function MegaMenu() {
  const { data: categories, isLoading } = useCategories();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  const active: Category | undefined = categories?.find((c) => c.id === activeId) ?? categories?.[0];

  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hide = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };

  return (
    <div onMouseEnter={show} onMouseLeave={hide} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        className={cn(
          'flex h-12 items-center gap-1 px-3 text-sm font-medium transition-colors',
          open ? 'text-brand-600' : 'text-slate-700 hover:text-slate-900',
        )}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        {t('Categories')}
        <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-40 animate-fade-in border-t border-slate-100 bg-white shadow-pop">
          <div className="container-page grid grid-cols-12 gap-8 py-8">
            <ul className="col-span-3 space-y-0.5 border-r border-slate-100 pr-6" role="menu" aria-label={t('Departments')}>
              {isLoading &&
                Array.from({ length: 5 }, (_, i) => (
                  <li key={i}>
                    <Skeleton className="my-2 h-8" />
                  </li>
                ))}
              {categories?.map((c) => (
                <li key={c.id} role="none">
                  <Link
                    role="menuitem"
                    to={`/category/${c.slug}`}
                    onMouseEnter={() => setActiveId(c.id)}
                    onFocus={() => setActiveId(c.id)}
                    className={cn(
                      'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                      active?.id === c.id ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50',
                    )}
                  >
                    <span className="flex items-center gap-3">
                      {c.image && <img src={c.image} alt="" className="size-8 rounded-lg bg-slate-100 object-cover" />}
                      {c.name}
                    </span>
                    <ChevronRight className="size-4 opacity-60" />
                  </Link>
                </li>
              ))}
            </ul>

            {active && (
              <div key={active.id} className="col-span-6 animate-fade-in">
                <div className="mb-5 flex items-baseline justify-between">
                  <h3 className="text-lg font-bold text-slate-900">{active.name}</h3>
                  <Link to={`/category/${active.slug}`} className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                    {t('Shop all')} <ArrowRight className="size-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {active.children.map((sub) => (
                    <Link key={sub.id} to={`/category/${sub.slug}`} className="group">
                      <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                        {sub.image && <img src={sub.image} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-800 group-hover:text-brand-700">{sub.name}</p>
                      {sub.productCount !== undefined && <p className="text-xs text-slate-500">{t('{productCount} products', { productCount: sub.productCount })}</p>}
                      {sub.children.length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {sub.children.map((leaf) => (
                            <li key={leaf.id}>
                              <Link to={`/category/${leaf.slug}`} className="text-xs text-slate-500 hover:text-brand-700">
                                {leaf.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="col-span-3">
              <Link to="/deals" className="group relative block h-full min-h-64 overflow-hidden rounded-2xl bg-slate-900 p-6 text-white">
                <img src="/images/banners/promo-1.svg" alt="" className="absolute inset-0 size-full object-cover opacity-70 transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/30 to-transparent" />
                <div className="relative flex h-full flex-col justify-end">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">{t('Limited time')}</p>
                  <p className="mt-1 text-2xl font-bold leading-tight">{t('Up to 45% off seasonal favorites')}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold">
                    {t('Shop deals')} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
