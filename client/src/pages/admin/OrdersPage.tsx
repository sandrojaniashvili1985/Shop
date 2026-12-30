import { ChevronRight, CreditCard, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';
import { ORDER_STATUSES, type Order } from '@shop/shared';
import { Button } from '@/components/ui';
import { PageHeader } from '@/features/admin/components/AdminUI';
import { DataTable, TableEmpty, TableFooter, type Column } from '@/features/admin/components/DataTable';
import { FilterSelect, ListToolbar, SearchInput } from '@/features/admin/components/ListToolbar';
import { ORDER_STATUS_META, OrderStatusBadge } from '@/features/admin/components/StatusBadge';
import { useAdminOrders, useListParams } from '@/features/admin/hooks';
import { customerName } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { dateFormat, formatDate, formatNumber, formatPrice, pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';

const STATUS_OPTIONS = [{ value: '', label: t('All statuses') }, ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_META[s].label }))];

const formatTime = dateFormat({ hour: '2-digit', minute: '2-digit' });

const columns: Column<Order>[] = [
  {
    key: 'order',
    header: t('Order'),
    cell: (o) => (
      <Link to={`/admin/orders/${o.id}`} className="whitespace-nowrap font-semibold text-slate-900 hover:text-brand-600">
        {o.orderNumber}
      </Link>
    ),
  },
  {
    key: 'date',
    header: t('Date'),
    cell: (o) => (
      <div className="whitespace-nowrap">
        <p className="text-slate-700">{formatDate(o.createdAt)}</p>
        <p className="text-xs text-slate-400">{formatTime(new Date(o.createdAt))}</p>
      </div>
    ),
  },
  {
    key: 'customer',
    header: t('Customer'),
    cell: (o) => (
      <div className="min-w-0 max-w-[16rem]">
        <p className="truncate font-medium text-slate-900">{customerName(o)}</p>
        <p className="truncate text-xs text-slate-500">{o.email}</p>
      </div>
    ),
  },
  {
    key: 'items',
    header: t('Items'),
    align: 'right',
    cell: (o) => <span className="tabular-nums">{pluralize(o.items.reduce((s, i) => s + i.quantity, 0), 'item')}</span>,
  },
  {
    key: 'total',
    header: t('Total'),
    align: 'right',
    cell: (o) => <span className="font-semibold tabular-nums text-slate-900">{formatPrice(o.total)}</span>,
  },
  { key: 'status', header: t('Status'), cell: (o) => <OrderStatusBadge status={o.status} /> },
  {
    key: 'payment',
    header: t('Payment'),
    cell: (o) => (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-600">
        <CreditCard className="size-4 text-slate-400" aria-hidden />
        {o.paymentBrand} •••• {o.paymentLast4}
      </span>
    ),
  },
  {
    key: 'view',
    header: <span className="sr-only">{t('View')}</span>,
    align: 'right',
    cell: (o) => (
      <Link
        to={`/admin/orders/${o.id}`}
        className="inline-flex rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
        aria-label={t('View order {orderNumber}', { orderNumber: o.orderNumber })}
      >
        <ChevronRight className="size-4" />
      </Link>
    ),
  },
];

export default function OrdersPage() {
  useDocumentTitle(t('Orders · Admin'));
  const list = useListParams(['status'] as const);
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useAdminOrders(list.params);
  const hasFilters = !!(list.q || list.filters.status);

  return (
    <>
      <PageHeader title={t('Orders')} description={data ? t('{total} orders', { total: formatNumber(data.total) }) : t('Track and fulfil customer orders')} />

      <ListToolbar>
        <SearchInput value={list.q} onChange={list.setQ} placeholder={t('Search order # or email…')} label={t('Search orders')} />
        <FilterSelect label={t('Filter by status')} value={list.filters.status} onChange={(v) => list.setFilter('status', v)} options={STATUS_OPTIONS} />
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={list.reset}>
            {t('Clear filters')}
          </Button>
        )}
      </ListToolbar>

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(o) => o.id}
        loading={isLoading}
        fetching={isFetching && isPlaceholderData}
        error={error}
        onRetry={() => refetch()}
        minWidth={960}
        caption={t('Orders')}
        empty={
          <TableEmpty
            icon={<ShoppingBag className="size-5" />}
            title={hasFilters ? t('No orders match your filters') : t('No orders yet')}
            description={hasFilters ? t('Try another order number, email or status.') : t('Orders will appear here as soon as customers check out.')}
            action={
              hasFilters && (
                <Button variant="outline" size="sm" onClick={list.reset}>
                  {t('Clear filters')}
                </Button>
              )
            }
          />
        }
        footer={
          data && <TableFooter page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={list.setPage} />
        }
      />
    </>
  );
}
