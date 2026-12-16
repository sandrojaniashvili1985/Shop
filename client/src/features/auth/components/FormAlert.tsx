import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const tones = {
  error: { box: 'border-rose-200 bg-rose-50 text-rose-800', icon: AlertCircle, iconClass: 'text-rose-500' },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: CheckCircle2, iconClass: 'text-emerald-500' },
  info: { box: 'border-sky-200 bg-sky-50 text-sky-800', icon: Info, iconClass: 'text-sky-500' },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-800', icon: AlertCircle, iconClass: 'text-amber-500' },
};

export function FormAlert({
  tone = 'error',
  title,
  children,
  className,
}: {
  tone?: keyof typeof tones;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { box, icon: Icon, iconClass } = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex animate-fade-in gap-3 rounded-xl border px-4 py-3 text-sm', box, className)}
    >
      <Icon className={cn('mt-0.5 size-4.5 shrink-0', iconClass)} aria-hidden />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'opacity-90')}>{children}</div>}
      </div>
    </div>
  );
}
