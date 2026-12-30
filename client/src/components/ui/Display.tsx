import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';
import { Button } from './Button';

/* ------------------------------ Pagination ------------------------------ */

function pageRange(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

export function Pagination({ page, pages, onChange, className }: { page: number; pages: number; onChange: (p: number) => void; className?: string }) {
  if (pages <= 1) return null;
  const cell = 'flex size-10 items-center justify-center rounded-xl text-sm font-semibold transition-colors';
  return (
    <nav className={cn('flex items-center justify-center gap-1', className)} aria-label={t('Pagination')}>
      <button className={cn(cell, 'text-slate-600 hover:bg-slate-100 disabled:opacity-40')} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('Previous page')}>
        <ChevronLeft className="size-5" />
      </button>
      {pageRange(page, pages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="w-8 text-center text-slate-400">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(cell, p === page ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100')}
          >
            {p}
          </button>
        ),
      )}
      <button className={cn(cell, 'text-slate-600 hover:bg-slate-100 disabled:opacity-40')} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={t('Next page')}>
        <ChevronRight className="size-5" />
      </button>
    </nav>
  );
}

/* --------------------------------- Tabs --------------------------------- */

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export function Tabs({ items, defaultTab, className }: { items: TabItem[]; defaultTab?: string; className?: string }) {
  const [active, setActive] = useState(defaultTab ?? items[0]?.id);
  const baseId = useId();
  const onKeyDown = (e: KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    setActive(items[next].id);
    document.getElementById(`${baseId}-tab-${items[next].id}`)?.focus();
  };
  return (
    <div className={className}>
      <div role="tablist" className="scrollbar-none flex gap-1 overflow-x-auto border-b border-slate-200">
        {items.map((t, i) => (
          <button
            key={t.id}
            id={`${baseId}-tab-${t.id}`}
            role="tab"
            aria-selected={active === t.id}
            aria-controls={`${baseId}-panel-${t.id}`}
            tabIndex={active === t.id ? 0 : -1}
            onClick={() => setActive(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              '-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors',
              active === t.id ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {items.map((t) => (
        <div
          key={t.id}
          id={`${baseId}-panel-${t.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${t.id}`}
          hidden={active !== t.id}
          className="animate-fade-in pt-6"
        >
          {active === t.id && t.content}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- Accordion ------------------------------- */

export function Accordion({ title, children, defaultOpen = false, className }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={cn('border-b border-slate-200', className)}>
      <button
        className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-slate-900"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {title}
        <ChevronDown className={cn('size-4 shrink-0 text-slate-500 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <div id={id} className={cn('grid transition-all duration-300', open ? 'grid-rows-[1fr] pb-4 opacity-100' : 'grid-rows-[0fr] opacity-0')}>
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------ Breadcrumbs ------------------------------ */

export function Breadcrumbs({ items, className }: { items: { label: string; to?: string }[]; className?: string }) {
  return (
    <nav aria-label={t('Breadcrumb')} className={cn('text-sm', className)}>
      <ol className="flex flex-wrap items-center gap-1.5 text-slate-500">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 text-slate-300" aria-hidden />}
            {item.to && i < items.length - 1 ? (
              <Link to={item.to} className="transition-colors hover:text-slate-900">
                {item.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined} className="font-medium text-slate-800">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ------------------------------ Empty / Error ------------------------------ */

interface StateProps {
  title: string;
  description?: ReactNode;
  image?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, image, icon, action, className }: StateProps) {
  return (
    <div className={cn('flex animate-fade-up flex-col items-center px-4 py-16 text-center', className)}>
      {image ? (
        <img src={image} alt="" className="mb-6 h-40 w-auto" />
      ) : (
        icon && <div className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">{icon}</div>
      )}
      <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = t('Something went wrong'),
  description = t('We couldn’t load this content. Please check your connection and try again.'),
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={cn('flex flex-col items-center rounded-2xl border border-rose-100 bg-rose-50/50 px-6 py-12 text-center', className)}>
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
        <AlertTriangle className="size-6" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" leftIcon={<RefreshCw className="size-4" />} onClick={onRetry}>
          {t('Try again')}
        </Button>
      )}
    </div>
  );
}

/* ------------------------------ Section header ------------------------------ */

export function SectionHeader({ eyebrow, title, description, action, className }: { eyebrow?: string; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-8 flex flex-wrap items-end justify-between gap-4', className)}>
      <div>
        {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>}
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}
