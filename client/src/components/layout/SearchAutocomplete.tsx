import { ArrowRight, Search, Tag, TrendingUp, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { catalogApi } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import { Spinner } from '@/components/ui';
import { useClickOutside, useDebounce } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

const POPULAR = [t('Smartphones'), t('Laptops'), t('Audio'), t('Skincare'), t('Furniture')];

type Option = { key: string; label: string; sub?: string; image?: string; to: string; kind: 'product' | 'category' | 'brand' | 'query' };

function Highlight({ text, query }: { text: string; query: string }) {
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-transparent font-semibold text-slate-900">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export function SearchAutocomplete({ className, onNavigate, autoFocus }: { className?: string; onNavigate?: () => void; autoFocus?: boolean }) {
  const [params] = useSearchParams();
  const [value, setValue] = useState(params.get('q') ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const term = useDebounce(value.trim(), 250);

  useClickOutside(wrapperRef, () => setOpen(false), open);

  const { data, isFetching } = useQuery({
    queryKey: qk.suggest(term),
    queryFn: ({ signal }) => catalogApi.suggest(term, signal),
    enabled: term.length >= 2,
    staleTime: 60_000,
  });

  const options = useMemo<Option[]>(() => {
    if (term.length < 2 || !data) return [];
    return [
      ...data.categories.map((c) => ({ key: `c${c.id}`, label: c.name, sub: c.parentName ?? t('Category'), to: `/category/${c.slug}`, kind: 'category' as const })),
      ...data.brands.map((b) => ({ key: `b${b.id}`, label: b.name, sub: t('Brand'), to: `/shop?brands=${b.slug}`, kind: 'brand' as const })),
      ...data.products.map((p) => ({ key: `p${p.id}`, label: p.name, sub: `${p.brand} · ${formatPrice(p.price)}`, image: p.image, to: `/product/${p.slug}`, kind: 'product' as const })),
      { key: 'all', label: t('See all results for “{term}”', { term }), to: `/search?q=${encodeURIComponent(term)}`, kind: 'query' as const },
    ];
  }, [data, term]);

  useEffect(() => setActive(-1), [options]);

  const go = (to: string) => {
    setOpen(false);
    inputRef.current?.blur();
    onNavigate?.();
    navigate(to);
  };

  const submit = () => {
    const q = value.trim();
    if (active >= 0 && options[active]) return go(options[active].to);
    if (q) go(`/search?q=${encodeURIComponent(q)}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showPanel = open && (term.length < 2 ? value.length === 0 : true);

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            type="search"
            value={value}
            autoFocus={autoFocus}
            onChange={(e) => {
              setValue(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={t('Search products, brands and categories…')}
            aria-label={t('Search products')}
            role="combobox"
            aria-expanded={showPanel}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-20 text-sm text-slate-900 transition-all placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/15 [&::-webkit-search-cancel-button]:hidden"
          />
          <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {isFetching && <Spinner className="size-4 text-slate-400" />}
            {value && (
              <button type="button" onClick={() => { setValue(''); inputRef.current?.focus(); }} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label={t('Clear search')}>
                <X className="size-4" />
              </button>
            )}
            <button type="submit" className="flex size-8 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-brand-600" aria-label={t('Submit search')}>
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </form>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 animate-scale-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-pop">
          {term.length < 2 ? (
            <div className="p-4">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <TrendingUp className="size-3.5" /> {t('Popular searches')}
              </p>
              <div className="flex flex-wrap gap-2">
                {POPULAR.map((p) => (
                  <button key={p} onClick={() => go(`/search?q=${encodeURIComponent(p)}`)} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700 transition-colors hover:bg-brand-50 hover:text-brand-700">
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : options.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">{isFetching ? t('Searching…') : t('No matches for “{term}”', { term })}</p>
          ) : (
            <ul id={listId} role="listbox" className="max-h-[70vh] overflow-y-auto py-2">
              {options.map((o, i) => (
                <li
                  key={o.key}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={active === i}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(o.to)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm',
                    active === i && 'bg-slate-50',
                    o.kind === 'query' && 'mt-1 border-t border-slate-100 pt-3 font-semibold text-brand-600',
                  )}
                >
                  {o.kind === 'product' && <img src={o.image} alt="" className="size-11 shrink-0 rounded-lg bg-slate-100 object-cover" />}
                  {(o.kind === 'category' || o.kind === 'brand') && (
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                      {o.kind === 'category' ? <Search className="size-4" /> : <Tag className="size-4" />}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-slate-700">
                      {o.kind === 'query' ? o.label : <Highlight text={o.label} query={term} />}
                    </span>
                    {o.sub && <span className="block truncate text-xs text-slate-500">{o.sub}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
