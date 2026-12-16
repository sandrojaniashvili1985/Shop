import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface OptionCardProps {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  className?: string;
}

/** Radio input rendered as a selectable card (keyboard: arrow keys move between options in the group). */
export function OptionCard({ name, value, checked, onChange, children, className }: OptionCardProps) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer gap-3.5 rounded-2xl border bg-white p-4 transition-all duration-200 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/20',
        checked ? 'border-brand-500 bg-brand-50/40 shadow-sm ring-1 ring-brand-500' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60',
        className,
      )}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          checked ? 'border-brand-600 bg-brand-600' : 'border-slate-300 bg-white',
        )}
      >
        <span className={cn('size-2 rounded-full bg-white transition-transform', checked ? 'scale-100' : 'scale-0')} />
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  );
}
