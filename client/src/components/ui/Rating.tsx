import { Star } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { formatNumber, pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';

interface RatingProps {
  value: number;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
  className?: string;
}

const sizeMap = { sm: 'size-3.5', md: 'size-4', lg: 'size-5' };

export function Rating({ value, count, size = 'sm', showValue, className }: RatingProps) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <div className="flex items-center" role="img" aria-label={t('Rated {value} out of 5', { value: value.toFixed(1) })}>
        {[1, 2, 3, 4, 5].map((i) => {
          const fill = rounded >= i ? 100 : rounded >= i - 0.5 ? 50 : 0;
          return (
            <span key={i} className="relative inline-block">
              <Star className={cn(sizeMap[size], 'text-slate-200')} fill="currentColor" strokeWidth={0} />
              {fill > 0 && (
                <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill}%` }}>
                  <Star className={cn(sizeMap[size], 'text-amber-400')} fill="currentColor" strokeWidth={0} />
                </span>
              )}
            </span>
          );
        })}
      </div>
      {showValue && <span className="text-sm font-semibold text-slate-900">{value.toFixed(1)}</span>}
      {count !== undefined && <span className="text-xs text-slate-500">({formatNumber(count)})</span>}
    </div>
  );
}

export function RatingInput({ value, onChange, error }: { value: number; onChange: (v: number) => void; error?: string }) {
  const [hover, setHover] = useState(0);
  const labels = [t('Terrible'), t('Poor'), t('Average'), t('Good'), t('Excellent')];
  const shown = hover || value;
  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex" role="radiogroup" aria-label={t('Rating')} onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={value === i}
              aria-label={pluralize(i, 'star')}
              onMouseEnter={() => setHover(i)}
              onClick={() => onChange(i)}
              className="p-0.5 transition-transform hover:scale-110"
            >
              <Star className={cn('size-7', i <= shown ? 'text-amber-400' : 'text-slate-200')} fill="currentColor" strokeWidth={0} />
            </button>
          ))}
        </div>
        {shown > 0 && <span className="text-sm font-medium text-slate-600">{labels[shown - 1]}</span>}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
