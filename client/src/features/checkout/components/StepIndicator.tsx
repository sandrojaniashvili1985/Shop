import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import { CHECKOUT_STEPS, type CheckoutStepId } from '../draft';

interface StepIndicatorProps {
  current: number;
  maxReachable: number;
  onSelect: (step: CheckoutStepId) => void;
  className?: string;
}

export function StepIndicator({ current, maxReachable, onSelect, className }: StepIndicatorProps) {
  return (
    <nav aria-label={t('Checkout progress')} className={className}>
      <ol className="grid grid-cols-4 gap-2">
        {CHECKOUT_STEPS.map((step, i) => {
          const done = i < current;
          const active = i === current;
          const reachable = i <= maxReachable && !active;
          const content = (
            <>
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-300',
                  active && 'bg-brand-600 text-white shadow-lg shadow-brand-600/30 ring-4 ring-brand-100',
                  done && 'bg-emerald-500 text-white',
                  !active && !done && 'bg-slate-100 text-slate-500',
                )}
              >
                {done ? <Check className="size-4.5" aria-hidden /> : i + 1}
              </span>
              <span className="min-w-0 text-left max-sm:text-center">
                <span className={cn('block text-xs font-semibold sm:text-sm', active || done ? 'text-slate-900' : 'text-slate-500')}>
                  {step.label}
                </span>
                <span className="hidden truncate text-xs text-slate-500 xl:block">{step.description}</span>
              </span>
              <span className="sr-only">{done ? t('(completed)') : active ? t('(current step)') : ''}</span>
            </>
          );
          return (
            <li key={step.id} aria-current={active ? 'step' : undefined}>
              {reachable ? (
                <button
                  type="button"
                  onClick={() => onSelect(step.id)}
                  className="flex w-full flex-col items-center gap-2 rounded-xl p-1 transition-colors hover:bg-slate-50 sm:flex-row sm:gap-3"
                  aria-label={t('Go to {label} step', { label: step.label })}
                >
                  {content}
                </button>
              ) : (
                <div className="flex w-full flex-col items-center gap-2 p-1 sm:flex-row sm:gap-3">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand-500 to-emerald-500 transition-all duration-500"
          style={{ width: `${((current + 1) / CHECKOUT_STEPS.length) * 100}%` }}
        />
      </div>
    </nav>
  );
}
