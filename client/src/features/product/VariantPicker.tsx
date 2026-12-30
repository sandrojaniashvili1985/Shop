import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t, tx } from '@/lib/i18n';
import type { VariantSelection } from './useVariantSelection';

const statusLabel = { available: '', soldout: ` (${t('Sold out')})`, unavailable: ` (${t('unavailable in this combination')})` } as const;

export function VariantPicker({ selection, invalid }: { selection: VariantSelection; invalid?: boolean }) {
  const { hasColors, hasSizes, colorOptions, sizeOptions, color, size, selectColor, selectSize } = selection;
  if (!hasColors && !hasSizes) return null;

  return (
    <div className="space-y-6">
      {hasColors && (
        <fieldset>
          <legend className="mb-3 text-sm text-slate-600">
            {tx('Color: {span}', { span: <span className={cn('font-semibold', color ? 'text-slate-900' : invalid ? 'text-rose-600' : 'text-slate-400')}>
              {color ?? t('Select a color')}
            </span> })}
          </legend>
          <div className="flex flex-wrap gap-3">
            {colorOptions.map((o) => {
              const selected = o.value === color;
              const disabled = o.status !== 'available' && !selected;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => selectColor(o.value)}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={`${o.value}${statusLabel[o.status]}`}
                  title={`${o.value}${statusLabel[o.status]}`}
                  className={cn(
                    'relative flex size-11 items-center justify-center rounded-full ring-offset-2 transition-all',
                    selected ? 'ring-2 ring-slate-900' : 'ring-1 ring-slate-200 hover:ring-slate-400',
                    disabled && 'cursor-not-allowed opacity-40 hover:ring-slate-200',
                    invalid && !color && 'ring-rose-300',
                  )}
                >
                  <span className="size-9 rounded-full ring-1 ring-inset ring-black/10" style={{ backgroundColor: o.hex ?? '#e2e8f0' }} />
                  {selected && <Check className="absolute size-4 text-white mix-blend-difference" strokeWidth={3} />}
                  {o.status === 'soldout' && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
                      <span className="h-px w-12 rotate-45 bg-slate-700" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {hasSizes && (
        <fieldset>
          <legend className="mb-3 text-sm text-slate-600">
            {tx('Size: {span}', { span: <span className={cn('font-semibold', size ? 'text-slate-900' : invalid ? 'text-rose-600' : 'text-slate-400')}>
              {size ?? t('Select a size')}
            </span> })}
          </legend>
          <div className="flex flex-wrap gap-2">
            {sizeOptions.map((o) => {
              const selected = o.value === size;
              const disabled = o.status !== 'available' && !selected;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => selectSize(o.value)}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={`${o.value}${statusLabel[o.status]}`}
                  className={cn(
                    'relative h-11 min-w-14 overflow-hidden rounded-xl border px-4 text-sm font-semibold transition-all',
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-slate-900',
                    disabled && 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-200',
                    o.status === 'soldout' && 'line-through',
                    invalid && !size && !disabled && 'border-rose-300',
                  )}
                >
                  {o.value}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {(color || size) && (colorOptions.length > 1 || sizeOptions.length > 1) && (
        <button type="button" onClick={selection.reset} className="text-xs font-semibold text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline">
          {t('Clear selection')}
        </button>
      )}
    </div>
  );
}
