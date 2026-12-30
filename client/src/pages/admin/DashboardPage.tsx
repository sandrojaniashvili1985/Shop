import { AlertTriangle, ArrowRight, Banknote, PackageCheck, Receipt, ShoppingBag, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import type { AdminStats, Order } from '@shop/shared';
import { ErrorState, Skeleton } from '@/components/ui';
import { AdminCard, PageHeader, SegmentedControl, Thumb } from '@/features/admin/components/AdminUI';
import { DataTable, TableEmpty, type Column } from '@/features/admin/components/DataTable';
import { ChartLegend, SalesChart } from '@/features/admin/components/SalesChart';
import { StatCard, StatCardSkeleton } from '@/features/admin/components/StatCard';
import { OrderStatusBadge } from '@/features/admin/components/StatusBadge';
import { StatusDonut } from '@/features/admin/components/StatusDonut';
import { useAdminStats, type StatsRange } from '@/features/admin/hooks';
import { useDocumentTitle } from '@/hooks';
import { formatCompact, formatDate, formatNumber, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';

const RANGES: StatsRange[] = [7, 30, 90];

const recentColumns: Column<Order>[] = [
  {
    key: 'order',
    header: t('Order'),
    cell: (o) => (
      <Link to={`/admin/orders/${o.id}`} className="font-semibold text-slate-900 hover:text-brand-600">
        {o.orderNumber}
      </Link>
    ),
  },
  {
    key: 'customer',
    header: t('Customer'),
    cell: (o) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900">
          {o.customer ? `${o.customer.firstName} ${o.customer.lastName}` : o.shippingAddress.fullName}
        </p>
        <p className="truncate text-xs text-slate-500">{o.email}</p>
      </div>
    ),
  },
  { key: 'date', header: t('Date'), cell: (o) => <span className="whitespace-nowrap text-slate-500">{formatDate(o.createdAt)}</span> },
  { key: 'status', header: t('Status'), cell: (o) => <OrderStatusBadge status={o.status} /> },
  {
    key: 'total',
    header: t('Total'),
    align: 'right',
    cell: (o) => <span className="font-semibold tabular-nums text-slate-900">{formatPrice(o.total)}</span>,
  },
];

function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="space-y-4">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3">
          <Skeleton className="size-11 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/3 rounded" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function TopProducts({ stats }: { stats: AdminStats | undefined }) {
  if (!stats) return <ListSkeleton />;
  if (!stats.topProducts.length) return <p className="py-6 text-center text-sm text-slate-500">{t('No sales yet.')}</p>;
  const maxSold = Math.max(1, ...stats.topProducts.map((p) => p.soldCount));
  return (
    <ol className="space-y-4">
      {stats.topProducts.map((p, i) => (
        <li key={p.id} className="flex items-center gap-3">
          <span className="w-4 text-center text-xs font-semibold text-slate-400">{i + 1}</span>
          <Thumb src={p.image} />
          <div className="min-w-0 flex-1">
            <Link to={`/admin/products/${p.id}`} className="block truncate text-sm font-medium text-slate-900 hover:text-brand-600">
              {p.name}
            </Link>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${(p.soldCount / maxSold) * 100}%` }} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold tabular-nums text-slate-900">{formatPrice(p.revenue)}</p>
            <p className="text-xs tabular-nums text-slate-500">{t('{soldCount} sold', { soldCount: formatNumber(p.soldCount) })}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function LowStock({ stats }: { stats: AdminStats | undefined }) {
  if (!stats) return <ListSkeleton rows={4} />;
  if (!stats.lowStock.length)
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <PackageCheck className="size-5" aria-hidden />
        </span>
        <p className="text-sm font-medium text-slate-900">{t('All products are well stocked')}</p>
      </div>
    );
  return (
    <ul className="-mx-2 space-y-1">
      {stats.lowStock.map((p) => (
        <li key={p.id}>
          <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-slate-50">
            <Thumb src={p.image} className="size-10" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{p.name}</span>
            <span
              className={
                p.stock <= 0
                  ? 'rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200'
                  : 'rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200'
              }
            >
              {p.stock <= 0 ? t('Out of stock') : t('{stock} left', { stock: p.stock })}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  useDocumentTitle(t('Admin dashboard'));
  const user = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const rangeParam = Number(searchParams.get('range'));
  const range: StatsRange = RANGES.includes(rangeParam as StatsRange) ? (rangeParam as StatsRange) : 30;
  const { data: stats, isLoading, isError, isFetching, isPlaceholderData, refetch } = useAdminStats(range);

  const setRange = (value: StatsRange) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === 30) next.delete('range');
        else next.set('range', String(value));
        return next;
      },
      { replace: true },
    );

  const periodHint = t('vs previous {range} days', { range });
  const stale = isFetching && isPlaceholderData;

  return (
    <>
      <PageHeader
        title={t('Dashboard')}
        description={user ? t('Welcome back, {firstName}. Here’s what’s happening in your store.', { firstName: user.firstName }) : t('Store performance at a glance.')}
        actions={
          <SegmentedControl
            label={t('Date range')}
            value={String(range) as `${StatsRange}`}
            onChange={(v) => setRange(Number(v) as StatsRange)}
            options={RANGES.map((r) => ({ value: String(r) as `${StatsRange}`, label: t('{r} days', { r }) }))}
          />
        }
      />

      {isError && !stats ? (
        <ErrorState title={t('Couldn’t load dashboard')} onRetry={() => refetch()} />
      ) : (
        <div className={stale ? 'space-y-6 opacity-70 transition-opacity' : 'space-y-6 transition-opacity'}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {isLoading || !stats ? (
              Array.from({ length: 4 }, (_, i) => <StatCardSkeleton key={i} />)
            ) : (
              <>
                <StatCard
                  label={t('Revenue')}
                  value={formatPrice(stats.revenue)}
                  change={stats.revenueChange}
                  hint={periodHint}
                  icon={<Banknote className="size-4.5" />}
                />
                <StatCard
                  label={t('Orders')}
                  value={formatNumber(stats.orders)}
                  change={stats.ordersChange}
                  hint={periodHint}
                  icon={<ShoppingBag className="size-4.5" />}
                  accent="sky"
                />
                <StatCard
                  label={t('New customers')}
                  value={formatNumber(stats.customers)}
                  change={stats.customersChange}
                  hint={periodHint}
                  icon={<Users className="size-4.5" />}
                  accent="emerald"
                />
                <StatCard
                  label={t('Avg. order value')}
                  value={formatPrice(stats.averageOrderValue)}
                  hint={t('Excludes cancelled orders')}
                  icon={<Receipt className="size-4.5" />}
                  accent="amber"
                />
              </>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <AdminCard
              className="lg:col-span-2"
              title={t('Sales overview')}
              description={stats
                  ? t('{revenue} revenue · {orders} orders in the last {range} days', { revenue: formatPrice(stats.revenue), orders: formatCompact(stats.orders), range })
                  : t('Last {range} days', { range })}
              action={<ChartLegend />}
            >
              {stats ? <SalesChart data={stats.salesByDay} /> : <Skeleton className="h-[300px] w-full rounded-xl" />}
            </AdminCard>

            <AdminCard title={t('Orders by status')} description={t('Placed in the last {range} days', { range })}>
              {stats ? (
                <StatusDonut counts={stats.ordersByStatus} />
              ) : (
                <div className="flex flex-col items-center gap-6">
                  <Skeleton className="size-40 rounded-full" />
                  <div className="w-full space-y-2">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Skeleton key={i} className="h-5 w-full rounded" />
                    ))}
                  </div>
                </div>
              )}
            </AdminCard>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <AdminCard
              className="lg:col-span-2"
              title={t('Recent orders')}
              action={
                <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                  {t('View all')} <ArrowRight className="size-4" />
                </Link>
              }
              bodyClassName="p-0 sm:p-0"
            >
              <DataTable
                columns={recentColumns}
                rows={stats?.recentOrders}
                rowKey={(o) => o.id}
                loading={!stats}
                skeletonRows={5}
                minWidth={600}
                caption={t('Recent orders')}
                className="rounded-none border-0 shadow-none"
                empty={<TableEmpty icon={<ShoppingBag className="size-5" />} title={t('No orders yet')} description={t('New orders will show up here.')} />}
              />
            </AdminCard>

            <div className="space-y-6">
              <AdminCard title={t('Top products')} description={t('Highest revenue from orders')}>
                <TopProducts stats={stats} />
              </AdminCard>
              <AdminCard
                title={
                  <span className="flex items-center gap-2">
                    {t('Low stock')}
                    {stats && stats.lowStock.length > 0 && <AlertTriangle className="size-4 text-amber-500" aria-label={t('Attention needed')} />}
                  </span>
                }
                description={t('Restock these products soon')}
                action={
                  <Link to="/admin/products?status=lowstock" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                    {t('View all')}
                  </Link>
                }
              >
                <LowStock stats={stats} />
              </AdminCard>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
