import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';

interface QuantitySelectorProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
}

export function QuantitySelector({ value, onChange, min = 1, max, size = 'md', disabled, className }: QuantitySelectorProps) {
  const btn = cn(
    'flex items-center justify-center text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40',
    size === 'sm' ? 'size-8' : 'size-11',
  );
  return (
    <div
      className={cn('inline-flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white', className)}
      role="group"
      aria-label={t('Quantity')}
    >
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label={t('Decrease quantity')}>
        <Minus className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        aria-label={t('Quantity')}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(Math.max(min, Math.min(max, Math.round(next))));
        }}
        className={cn(
          'w-10 border-x border-slate-200 bg-transparent text-center text-sm font-semibold text-slate-900 [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
          size === 'sm' ? 'h-8' : 'h-11 w-12',
        )}
      />
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={t('Increase quantity')}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}
