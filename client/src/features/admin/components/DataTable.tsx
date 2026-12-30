import type { ReactNode } from 'react';
import { ErrorState, Pagination, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { tx } from '@/lib/i18n';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  headerClassName?: string;
  /** Skeleton shape rendered while loading. */
  skeleton?: ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  /** Shows a subtle fade while background-refetching (e.g. paging with placeholder data). */
  fetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: ReactNode;
  skeletonRows?: number;
  caption?: string;
  minWidth?: number;
  rowClassName?: (row: T) => string | undefined;
  footer?: ReactNode;
  className?: string;
}

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' };

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  fetching,
  error,
  onRetry,
  empty,
  skeletonRows = 8,
  caption,
  minWidth = 720,
  rowClassName,
  footer,
  className,
}: DataTableProps<T>) {
  const showSkeleton = loading && !rows;

  if (error && !rows) {
    return (
      <div className={cn('rounded-2xl border border-slate-200 bg-white p-6', className)}>
        <ErrorState onRetry={onRetry} className="border-0 bg-transparent" />
      </div>
    );
  }

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)]', className)}>
      <div className="overflow-x-auto">
        <table
          className={cn('w-full border-collapse text-sm transition-opacity', fetching && !showSkeleton && 'opacity-60')}
          style={{ minWidth }}
          aria-busy={loading || fetching || undefined}
        >
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 first:pl-5 last:pr-5',
                    alignClass[col.align ?? 'left'],
                    col.headerClassName,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {showSkeleton &&
              Array.from({ length: skeletonRows }, (_, i) => (
                <tr key={`sk-${i}`}>
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-4 py-4 first:pl-5 last:pr-5', alignClass[col.align ?? 'left'])}>
                      {col.skeleton ?? <Skeleton className={cn('h-4 rounded-md', col.align === 'right' ? 'ml-auto w-16' : 'w-24')} />}
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton &&
              rows?.map((row, i) => (
                <tr key={rowKey(row)} className={cn('group transition-colors hover:bg-slate-50/70', rowClassName?.(row))}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn('px-4 py-3.5 align-middle text-slate-700 first:pl-5 last:pr-5', alignClass[col.align ?? 'left'], col.className)}
                    >
                      {col.cell(row, i)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!showSkeleton && rows && rows.length === 0 && <div className="border-t border-slate-100">{empty}</div>}
      {footer}
    </div>
  );
}

export function TableFooter({
  page,
  pages,
  total,
  limit,
  onPageChange,
}: {
  page: number;
  pages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}) {
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row">
      <p className="text-sm text-slate-500">
        {tx('Showing {span}–{span2} of {span3}', { span: <span className="font-semibold text-slate-900">{formatNumber(from)}</span>, span2: <span className="font-semibold text-slate-900">{formatNumber(to)}</span>, span3: <span className="font-semibold text-slate-900">{formatNumber(total)}</span> })}
      </p>
      <Pagination page={page} pages={pages} onChange={onPageChange} className="[&_button]:size-9" />
    </div>
  );
}

export function TableEmpty({ icon, title, description, action }: { icon: ReactNode; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">{icon}</div>
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
