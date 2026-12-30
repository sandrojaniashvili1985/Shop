import { Shield, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ROLES, type AdminUserRow, type Role } from '@shop/shared';
import { Badge, Button, ConfirmDialog, Skeleton } from '@/components/ui';
import { InitialsAvatar, PageHeader } from '@/features/admin/components/AdminUI';
import { DataTable, TableEmpty, TableFooter, type Column } from '@/features/admin/components/DataTable';
import { ListToolbar, SearchInput } from '@/features/admin/components/ListToolbar';
import { useAdminUsers, useListParams, useUpdateUserRole } from '@/features/admin/hooks';
import { initials } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatDate, formatNumber, formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';

const ROLE_LABEL: Record<Role, string> = { USER: t('Customer'), ADMIN: t('Admin') };

export default function UsersPage() {
  useDocumentTitle(t('Customers · Admin'));
  const currentUserId = useAuthStore((s) => s.user?.id);
  const list = useListParams();
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useAdminUsers(list.params);
  const updateRole = useUpdateUserRole();
  const [pending, setPending] = useState<{ user: AdminUserRow; role: Role } | null>(null);

  const columns: Column<AdminUserRow>[] = [
    {
      key: 'user',
      header: t('Customer'),
      skeleton: (
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-32 rounded" />
            <Skeleton className="h-3 w-44 rounded" />
          </div>
        </div>
      ),
      cell: (u) => (
        <div className="flex min-w-0 items-center gap-3">
          <InitialsAvatar text={initials(u.firstName, u.lastName)} seed={u.id} />
          <div className="min-w-0 max-w-[18rem]">
            <p className="flex items-center gap-2 truncate font-semibold text-slate-900">
              {u.firstName} {u.lastName}
              {u.id === currentUserId && <Badge tone="info">{t('You')}</Badge>}
            </p>
            <a href={`mailto:${u.email}`} className="block truncate text-xs text-slate-500 hover:text-brand-600">
              {u.email}
            </a>
          </div>
        </div>
      ),
    },
    { key: 'joined', header: t('Joined'), cell: (u) => <span className="whitespace-nowrap text-slate-500">{formatDate(u.createdAt)}</span> },
    {
      key: 'orders',
      header: t('Orders'),
      align: 'right',
      cell: (u) =>
        u.orderCount > 0 ? (
          <Link to={`/admin/orders?q=${encodeURIComponent(u.email)}`} className="font-medium tabular-nums text-slate-700 hover:text-brand-600">
            {formatNumber(u.orderCount)}
          </Link>
        ) : (
          <span className="tabular-nums text-slate-400">0</span>
        ),
    },
    {
      key: 'spent',
      header: t('Total spent'),
      align: 'right',
      cell: (u) => <span className="font-semibold tabular-nums text-slate-900">{formatPrice(u.totalSpent)}</span>,
    },
    {
      key: 'role',
      header: t('Role'),
      cell: (u) => (
        <Badge tone={u.role === 'ADMIN' ? 'brand' : 'neutral'}>
          {u.role === 'ADMIN' && <Shield className="size-3" aria-hidden />}
          {ROLE_LABEL[u.role]}
        </Badge>
      ),
    },
    {
      key: 'change',
      header: t('Change role'),
      align: 'right',
      skeleton: <Skeleton className="ml-auto h-9 w-28 rounded-lg" />,
      cell: (u) => {
        const self = u.id === currentUserId;
        return (
          <div className="flex justify-end" title={self ? t('You can’t change your own role') : undefined}>
            <label htmlFor={`role-${u.id}`} className="sr-only">
              {t('Role for {firstName} {lastName}', { firstName: u.firstName, lastName: u.lastName })}
            </label>
            <select
              id={`role-${u.id}`}
              value={u.role}
              disabled={self || updateRole.isPending}
              onChange={(e) => setPending({ user: u, role: e.target.value as Role })}
              className={cn(
                'h-9 rounded-lg border border-slate-300 bg-white pl-3 pr-8 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15',
                'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
              )}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title={t('Customers')} description={data ? t('{total} registered accounts', { total: formatNumber(data.total) }) : t('People who shop with you')} />

      <ListToolbar>
        <SearchInput value={list.q} onChange={list.setQ} placeholder={t('Search name or email…')} label={t('Search customers')} />
      </ListToolbar>

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(u) => u.id}
        loading={isLoading}
        fetching={isFetching && isPlaceholderData}
        error={error}
        onRetry={() => refetch()}
        minWidth={880}
        caption={t('Customers')}
        empty={
          <TableEmpty
            icon={<Users className="size-5" />}
            title={list.q ? t('No customers match your search') : t('No customers yet')}
            description={list.q ? t('Try another name or email address.') : t('Registered customers will appear here.')}
            action={
              list.q && (
                <Button variant="outline" size="sm" onClick={list.reset}>
                  {t('Clear search')}
                </Button>
              )
            }
          />
        }
        footer={
          data && <TableFooter page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={list.setPage} />
        }
      />

      <ConfirmDialog
        open={!!pending}
        onClose={() => setPending(null)}
        danger={pending?.role === 'USER'}
        loading={updateRole.isPending}
        title={pending?.role === 'ADMIN' ? t('Grant admin access?') : t('Remove admin access?')}
        confirmLabel={pending?.role === 'ADMIN' ? t('Make admin') : t('Make customer')}
        onConfirm={() => pending && updateRole.mutate({ id: pending.user.id, role: pending.role }, { onSuccess: () => setPending(null) })}
        message={
          pending && (
            <p>
              {pending.role === 'ADMIN' ? (
                <>
                  {tx('{span} will get full access to the admin dashboard, including orders, products and customer data.', { span: <span className="font-semibold text-slate-900">
                    {pending.user.firstName} {pending.user.lastName}
                  </span> })}
                </>
              ) : (
                <>
                  {tx('{span} will lose access to the admin dashboard and become a regular customer.', { span: <span className="font-semibold text-slate-900">
                    {pending.user.firstName} {pending.user.lastName}
                  </span> })}
                </>
              )}
            </p>
          )
        }
      />
    </>
  );
}
