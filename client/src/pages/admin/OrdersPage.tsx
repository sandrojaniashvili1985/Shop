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
import { formatDate, formatPrice, pluralize } from '@/lib/format';

const STATUS_OPTIONS = [{ value: '', label: 'All statuses' }, ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_META[s].label }))];

const timeFormatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

const columns: Column<Order>[] = [
  {
    key: 'order',
    header: 'Order',
    cell: (o) => (
      <Link to={`/admin/orders/${o.id}`} className="whitespace-nowrap font-semibold text-slate-900 hover:text-brand-600">
        {o.orderNumber}
      </Link>
    ),
  },
  {
    key: 'date',
    header: 'Date',
    cell: (o) => (
      <div className="whitespace-nowrap">
        <p className="text-slate-700">{formatDate(o.createdAt)}</p>
        <p className="text-xs text-slate-400">{timeFormatter.format(new Date(o.createdAt))}</p>
      </div>
    ),
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (o) => (
      <div className="min-w-0 max-w-[16rem]">
        <p className="truncate font-medium text-slate-900">{customerName(o)}</p>
        <p className="truncate text-xs text-slate-500">{o.email}</p>
      </div>
    ),
  },
  {
    key: 'items',
    header: 'Items',
    align: 'right',
    cell: (o) => <span className="tabular-nums">{pluralize(o.items.reduce((s, i) => s + i.quantity, 0), 'item')}</span>,
  },
  {
    key: 'total',
    header: 'Total',
    align: 'right',
    cell: (o) => <span className="font-semibold tabular-nums text-slate-900">{formatPrice(o.total)}</span>,
  },
  { key: 'status', header: 'Status', cell: (o) => <OrderStatusBadge status={o.status} /> },
  {
    key: 'payment',
    header: 'Payment',
    cell: (o) => (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-600">
        <CreditCard className="size-4 text-slate-400" aria-hidden />
        {o.paymentBrand} •••• {o.paymentLast4}
      </span>
    ),
  },
  {
    key: 'view',
    header: <span className="sr-only">View</span>,
    align: 'right',
    cell: (o) => (
      <Link
        to={`/admin/orders/${o.id}`}
        className="inline-flex rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
        aria-label={`View order ${o.orderNumber}`}
      >
        <ChevronRight className="size-4" />
      </Link>
    ),
  },
];

export default function OrdersPage() {
  useDocumentTitle('Orders · Admin');
  const list = useListParams(['status'] as const);
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useAdminOrders(list.params);
  const hasFilters = !!(list.q || list.filters.status);

  return (
    <>
      <PageHeader title="Orders" description={data ? `${data.total.toLocaleString()} orders` : 'Track and fulfil customer orders'} />

      <ListToolbar>
        <SearchInput value={list.q} onChange={list.setQ} placeholder="Search order # or email…" label="Search orders" />
        <FilterSelect label="Filter by status" value={list.filters.status} onChange={(v) => list.setFilter('status', v)} options={STATUS_OPTIONS} />
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={list.reset}>
            Clear filters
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
        caption="Orders"
        empty={
          <TableEmpty
            icon={<ShoppingBag className="size-5" />}
            title={hasFilters ? 'No orders match your filters' : 'No orders yet'}
            description={hasFilters ? 'Try another order number, email or status.' : 'Orders will appear here as soon as customers check out.'}
            action={
              hasFilters && (
                <Button variant="outline" size="sm" onClick={list.reset}>
                  Clear filters
                </Button>
              )
            }
          />
        }
        footer={
          data && <TableFooter page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={list.setPage} noun="orders" />
        }
      />
    </>
  );
}
