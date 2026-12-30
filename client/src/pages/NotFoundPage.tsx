import { ArrowRight, Home, Search, ShoppingBag } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ButtonLink, Skeleton } from '@/components/ui';
import { useCategories } from '@/features/catalog/hooks';
import { useDocumentTitle } from '@/hooks';
import { t, tx } from '@/lib/i18n';

export default function NotFoundPage() {
  useDocumentTitle(t('Page not found'));
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const { data: categories, isPending } = useCategories();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/shop');
  };

  const popular = (categories ?? []).flatMap((c) => [c, ...c.children.slice(0, 2)]).slice(0, 12);

  return (
    <div className="container-page flex flex-col items-center py-16 text-center sm:py-24">
      <img src="/images/banners/not-found.svg" alt="" className="h-48 w-auto animate-scale-in sm:h-60" />
      <p className="mt-8 text-sm font-bold uppercase tracking-[0.2em] text-brand-600">{t('Error 404')}</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t('This page has wandered off')}</h1>
      <p className="mt-3 max-w-md text-slate-500">
        {t('The page you’re looking for doesn’t exist or has been moved. Try a search, or pick up from one of these popular spots.')}
      </p>

      <form onSubmit={onSubmit} role="search" className="mt-8 w-full max-w-md">
        <div className="flex gap-2 rounded-2xl bg-white p-1.5 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
          <label htmlFor="nf-search" className="sr-only">
            {t('Search products')}
          </label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="nf-search"
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={t('Search products, brands…')}
              className="h-11 w-full rounded-xl bg-transparent pl-9 pr-3 text-sm focus:outline-none"
            />
          </div>
          <button type="submit" className="h-11 shrink-0 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-brand-600">
            {t('Search')}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {tx('Or {link}', { link: <Link to="/shop" className="font-medium text-brand-600 hover:underline">
            {t('browse the full shop')}
          </Link> })}
        </p>
      </form>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/" variant="outline">
          <Home className="size-4" /> {t('Go home')}
        </ButtonLink>
        <ButtonLink to="/shop">
          <ShoppingBag className="size-4" /> {t('Continue shopping')}
        </ButtonLink>
      </div>

      <div className="mt-14 w-full max-w-3xl">
        <p className="text-sm font-semibold text-slate-900">{t('Popular categories')}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {isPending
            ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9 w-24 rounded-full" />)
            : popular.map((c) => (
                <Link
                  key={c.id}
                  to={`/category/${c.slug}`}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-900 hover:shadow-card"
                >
                  {c.name}
                  <ArrowRight className="size-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
        </div>
      </div>
    </div>
  );
}
