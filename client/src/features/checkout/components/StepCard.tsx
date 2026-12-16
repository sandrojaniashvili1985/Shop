import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function StepCard({
  title,
  description,
  icon,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('animate-fade-up rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-8', className)}>
      <div className="mb-6 flex items-start gap-4">
        {icon && (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600" aria-hidden>
            {icon}
          </span>
        )}
        <div>
          <h2 data-step-heading tabIndex={-1} className="text-xl font-semibold tracking-tight text-slate-900 focus:outline-none">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function StepActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between', className)}>
      {children}
    </div>
  );
}
