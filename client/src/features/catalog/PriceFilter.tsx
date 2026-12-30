import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useDebounce } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

const QUICK_RANGES: { label: string; min?: number; max?: number }[] = [
  { label: t('Under {value}', { value: formatPrice(25) }), max: 25 },
  { label: `${formatPrice(25)} – ${formatPrice(50)}`, min: 25, max: 50 },
  { label: `${formatPrice(50)} – ${formatPrice(100)}`, min: 50, max: 100 },
  { label: `${formatPrice(100)} – ${formatPrice(250)}`, min: 100, max: 250 },
  { label: t('{value} & above', { value: formatPrice(250) }), min: 250 },
];

const parse = (raw: string) => {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

interface PriceFilterProps {
  min?: number;
  max?: number;
  range?: { min: number; max: number };
  onApply: (min?: number, max?: number) => void;
}

/**
 * Local input state is seeded from the URL; the parent remounts this component (via `key`)
 * whenever the applied range changes so the inputs never drift from the URL.
 */
export function PriceFilter({ min, max, range, onApply }: PriceFilterProps) {
  const [minRaw, setMinRaw] = useState(min?.toString() ?? '');
  const [maxRaw, setMaxRaw] = useState(max?.toString() ?? '');
  const debouncedMin = useDebounce(minRaw, 900);
  const debouncedMax = useDebounce(maxRaw, 900);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  const apply = (nextMinRaw = minRaw, nextMaxRaw = maxRaw) => {
    let nextMin = parse(nextMinRaw);
    let nextMax = parse(nextMaxRaw);
    if (nextMin !== undefined && nextMax !== undefined && nextMin > nextMax) [nextMin, nextMax] = [nextMax, nextMin];
    if (nextMin === min && nextMax === max) return;
    onApplyRef.current(nextMin, nextMax);
  };

  useEffect(() => {
    let nextMin = parse(debouncedMin);
    let nextMax = parse(debouncedMax);
    if (nextMin !== undefined && nextMax !== undefined && nextMin > nextMax) [nextMin, nextMax] = [nextMax, nextMin];
    if (nextMin !== min || nextMax !== max) onApplyRef.current(nextMin, nextMax);
    // Only react to debounced typing; `min`/`max` changes remount the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedMin, debouncedMax]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apply();
    }
  };

  const field =
    'h-10 w-full rounded-lg border border-slate-300 bg-white pl-7 pr-2 text-sm tabular-nums placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15';

  return (
    <div>
      <div className="flex items-center gap-2">
        <label className="relative flex-1">
          <span className="sr-only">{t('Minimum price')}</span>
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">₾</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={minRaw}
            onChange={(e) => setMinRaw(e.target.value)}
            onBlur={() => apply()}
            onKeyDown={onKeyDown}
            placeholder={range ? String(Math.floor(range.min)) : t('Min')}
            className={field}
          />
        </label>
        <span className="text-slate-400" aria-hidden>
          –
        </span>
        <label className="relative flex-1">
          <span className="sr-only">{t('Maximum price')}</span>
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">₾</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={maxRaw}
            onChange={(e) => setMaxRaw(e.target.value)}
            onBlur={() => apply()}
            onKeyDown={onKeyDown}
            placeholder={range ? String(Math.ceil(range.max)) : t('Max')}
            className={field}
          />
        </label>
      </div>
      {range && range.max > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          {t('Prices range from {min} to {max}', { min: formatPrice(range.min), max: formatPrice(range.max) })}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_RANGES.map((r) => {
          const active = r.min === min && r.max === max;
          return (
            <button
              key={r.label}
              type="button"
              aria-pressed={active}
              onClick={() => (active ? onApply(undefined, undefined) : onApply(r.min, r.max))}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                active
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900',
              )}
            >
              {r.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
