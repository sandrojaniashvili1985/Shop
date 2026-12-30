import { Tag, X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { CouponState } from '../useCoupon';

export function CouponForm({ state, className, hint = true }: { state: CouponState; className?: string; hint?: boolean }) {
  const [value, setValue] = useState('');
  const inputId = useId();
  const errorId = `${inputId}-error`;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const code = value.trim();
    if (!code) return;
    state.apply(code, { onSuccess: () => setValue('') });
  };

  if (state.code) {
    return (
      <div className={cn('flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5', className)}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            {state.isValidating && !state.coupon ? <Spinner className="size-4" /> : <Tag className="size-4" aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-wide text-emerald-800">{state.code}</p>
            <p className="truncate text-xs text-emerald-700">
              {state.coupon ? `${state.coupon.description} · −${formatPrice(state.coupon.discount)}` : t('Checking coupon…')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={state.remove}
          className="rounded-lg p-1.5 text-emerald-700 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
          aria-label={t('Remove coupon {code}', { code: state.code })}
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={className} noValidate>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-slate-700">
        {t('Promo code')}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Tag className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id={inputId}
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase());
              if (state.applyError) state.resetApplyError();
            }}
            placeholder={t('Enter code')}
            autoComplete="off"
            maxLength={30}
            aria-invalid={!!state.applyError || undefined}
            aria-describedby={state.applyError ? errorId : undefined}
            className={cn(
              'h-11 w-full rounded-xl border bg-white pl-10 pr-3 text-sm font-medium uppercase tracking-wide text-slate-900 placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-4',
              state.applyError
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                : 'border-slate-300 hover:border-slate-400 focus:border-brand-500 focus:ring-brand-500/15',
            )}
          />
        </div>
        <Button type="submit" variant="dark" loading={state.isApplying} disabled={!value.trim()}>
          {t('Apply')}
        </Button>
      </div>
      {state.applyError ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
          {state.applyError}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{t('Try WELCOME10 for 10% off your order.')}</p>
      )}
    </form>
  );
}
