import { ArrowRight, Heart, MapPin, Package, ShieldCheck, ShoppingBag, UserRound, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, ButtonLink, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AccountPageHeader, AddressDisplay, OrderCard, OrderCardSkeleton } from '@/features/account/components';
import { useAddresses, useOrders } from '@/features/account/hooks';
import { useWishlistIds } from '@/features/wishlist/hooks';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

function StatCard({ icon: Icon, label, value, to, loading }: { icon: LucideIcon; label: string; value: number; to: string; loading?: boolean }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
        <Icon className="size-5.5" aria-hidden />
      </span>
      <span className="min-w-0">
        {loading ? <Skeleton className="mb-1 h-7 w-10" /> : <span className="block text-2xl font-bold text-slate-900 tabular-nums">{value}</span>}
        <span className="block text-sm text-slate-500">{label}</span>
      </span>
    </Link>
  );
}

const QUICK_LINKS = [
  { to: '/account/orders', icon: Package, title: t('Track orders'), text: t('View status & order history') },
  { to: '/account/addresses', icon: MapPin, title: t('Addresses'), text: t('Manage shipping addresses') },
  { to: '/account/profile', icon: UserRound, title: t('Profile'), text: t('Update your personal details') },
  { to: '/account/security', icon: ShieldCheck, title: t('Security'), text: t('Change your password') },
  { to: '/wishlist', icon: Heart, title: t('Wishlist'), text: t('Items you’ve saved for later') },
  { to: '/shop', icon: ShoppingBag, title: t('Keep shopping'), text: t('Discover new arrivals') },
];

export default function AccountOverviewPage() {
  useDocumentTitle(t('My account'));
  const orders = useOrders(1);
  const addresses = useAddresses();
  const wishlistIds = useWishlistIds();
  const recent = orders.data?.items.slice(0, 3) ?? [];
  const defaultAddress = addresses.data?.find((a) => a.isDefault) ?? addresses.data?.[0];

  return (
    <div className="space-y-10">
      <section aria-label={t('Account statistics')} className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Package} label={t('Total orders')} value={orders.data?.total ?? 0} to="/account/orders" loading={orders.isPending} />
        <StatCard icon={Heart} label={t('Wishlist items')} value={wishlistIds.size} to="/wishlist" />
        <StatCard icon={MapPin} label={t('Saved addresses')} value={addresses.data?.length ?? 0} to="/account/addresses" loading={addresses.isPending} />
      </section>

      <section>
        <AccountPageHeader
          title={t('Recent orders')}
          description={t('Your latest purchases at a glance.')}
          action={
            recent.length > 0 && (
              <Link to="/account/orders" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('View all')} <ArrowRight className="size-4" />
              </Link>
            )
          }
        />
        {orders.isPending ? (
          <div className="space-y-4">
            <OrderCardSkeleton />
            <OrderCardSkeleton />
          </div>
        ) : orders.isError ? (
          <ErrorState title={t('We couldn’t load your orders')} onRetry={() => void orders.refetch()} />
        ) : recent.length === 0 ? (
          <EmptyState
            className="rounded-2xl border border-dashed border-slate-200 py-12"
            icon={<Package className="size-7" />}
            title={t('No orders yet')}
            description={t('When you place an order, it will show up here.')}
            action={<ButtonLink to="/shop">{t('Start shopping')}</ButtonLink>}
          />
        ) : (
          <div className="space-y-4">
            {recent.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <section>
          <AccountPageHeader title={t('Quick links')} />
          <ul className="grid gap-3 sm:grid-cols-2">
            {QUICK_LINKS.map(({ to, icon: Icon, title, text }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 p-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <Icon className="size-5 shrink-0 text-slate-400 transition-colors group-hover:text-brand-600" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{title}</span>
                    <span className="block truncate text-xs text-slate-500">{text}</span>
                  </span>
                  <ArrowRight className="size-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <AccountPageHeader title={t('Default address')} />
          <div className="rounded-2xl border border-slate-200 p-5">
            {addresses.isPending ? (
              <div className="space-y-2" aria-hidden>
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : defaultAddress ? (
              <>
                <div className="mb-2 flex items-center gap-2">
                  {defaultAddress.label && <span className="text-sm font-semibold text-slate-900">{defaultAddress.label}</span>}
                  <Badge tone="brand">{t('Default')}</Badge>
                </div>
                <AddressDisplay address={defaultAddress} />
                <Link to="/account/addresses" className="mt-4 inline-flex text-sm font-semibold text-brand-600 hover:underline">
                  {t('Manage addresses')}
                </Link>
              </>
            ) : (
              <div className="text-sm text-slate-500">
                <p>{t('You haven’t saved an address yet.')}</p>
                <Link to="/account/addresses" className="mt-3 inline-flex font-semibold text-brand-600 hover:underline">
                  {t('Add an address')}
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
