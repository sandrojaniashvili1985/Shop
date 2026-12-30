import { ChevronDown, Inbox, Reply } from 'lucide-react';
import { useState } from 'react';
import type { ContactMessage } from '@shop/shared';
import { ErrorState, Skeleton } from '@/components/ui';
import { InitialsAvatar, PageHeader } from '@/features/admin/components/AdminUI';
import { TableEmpty, TableFooter } from '@/features/admin/components/DataTable';
import { useAdminMessages, useListParams, useMarkMessageRead } from '@/features/admin/hooks';
import { initials } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatDateTime, formatRelative, pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';

function MessageItem({ message, open, onToggle }: { message: ContactMessage; open: boolean; onToggle: () => void }) {
  const panelId = `message-${message.id}`;
  const [first, ...rest] = message.name.trim().split(/\s+/);
  const replyHref = `mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject}`)}&body=${encodeURIComponent(
    `\n\n---\nOn ${formatDateTime(message.createdAt)}, ${message.name} wrote:\n> ${message.message.split('\n').join('\n> ')}`,
  )}`;

  return (
    <li className={cn('transition-colors', open ? 'bg-slate-50/70' : !message.isRead && 'bg-brand-50/30')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50 sm:gap-4 sm:px-6"
      >
        <span className="mt-3.5 flex w-2 shrink-0 justify-center" aria-hidden>
          {!message.isRead && <span className="size-2 rounded-full bg-brand-600" />}
        </span>
        <InitialsAvatar text={initials(first, rest.at(-1))} seed={message.email} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={cn('truncate text-sm', message.isRead ? 'font-medium text-slate-700' : 'font-semibold text-slate-900')}>
              {message.name}
              <span className="ml-2 hidden font-normal text-slate-400 sm:inline">{message.email}</span>
            </span>
            <time dateTime={message.createdAt} className="shrink-0 text-xs text-slate-400" title={formatDateTime(message.createdAt)}>
              {formatRelative(message.createdAt)}
            </time>
          </span>
          <span className={cn('mt-0.5 block truncate text-sm', message.isRead ? 'text-slate-600' : 'font-semibold text-slate-900')}>
            {message.subject}
          </span>
          {!open && <span className="mt-0.5 block truncate text-sm text-slate-500">{message.message}</span>}
          {!message.isRead && <span className="sr-only">{t('(unread)')}</span>}
        </span>
        <ChevronDown className={cn('mt-3 size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div id={panelId} className="animate-fade-in px-4 pb-5 sm:pl-[5.5rem] sm:pr-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <dl className="mb-4 grid gap-1 text-xs text-slate-500 sm:grid-cols-2">
              <div>
                <dt className="inline">{t('From:')} </dt>
                <dd className="inline font-medium text-slate-700">
                  {t('{name} <{email}>', { name: message.name, email: message.email })}
                </dd>
              </div>
              <div className="sm:text-right">
                <dt className="inline">{t('Received:')} </dt>
                <dd className="inline font-medium text-slate-700">{formatDateTime(message.createdAt)}</dd>
              </div>
            </dl>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{message.message}</p>
            <a
              href={replyHref}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-xl bg-brand-600 px-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
            >
              <Reply className="size-4" aria-hidden /> {t('Reply by email')}
            </a>
          </div>
        </div>
      )}
    </li>
  );
}

export default function MessagesPage() {
  useDocumentTitle(t('Messages · Admin'));
  const list = useListParams();
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useAdminMessages(list.params);
  const markRead = useMarkMessageRead();
  const [openId, setOpenId] = useState<string | null>(null);

  const unread = data?.items.filter((m) => !m.isRead).length ?? 0;

  const toggle = (message: ContactMessage) => {
    const opening = openId !== message.id;
    setOpenId(opening ? message.id : null);
    if (opening && !message.isRead) markRead.mutate(message.id);
  };

  return (
    <>
      <PageHeader
        title={t('Messages')}
        description={data ? (unread ? t('{count} · {unread} unread on this page', { count: pluralize(data.total, 'message'), unread }) : pluralize(data.total, 'message')) : t('Messages sent via the contact form')}
      />

      {error && !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)]">
          {isLoading || !data ? (
            <ul className="divide-y divide-slate-100" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-48 rounded" />
                    <Skeleton className="h-3 w-3/4 rounded" />
                  </div>
                </li>
              ))}
            </ul>
          ) : data.items.length === 0 ? (
            <TableEmpty icon={<Inbox className="size-5" />} title={t('Inbox zero')} description={t('Messages from the contact form will appear here.')} />
          ) : (
            <ul className={cn('divide-y divide-slate-100 transition-opacity', isFetching && isPlaceholderData && 'opacity-60')}>
              {data.items.map((m) => (
                <MessageItem key={m.id} message={m} open={openId === m.id} onToggle={() => toggle(m)} />
              ))}
            </ul>
          )}
          {data && (
            <TableFooter page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={list.setPage} />
          )}
        </div>
      )}
    </>
  );
}
