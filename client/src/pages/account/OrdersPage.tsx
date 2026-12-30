import { Package } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { ButtonLink, EmptyState, ErrorState, Pagination } from '@/components/ui';
import { AccountPageHeader, OrderCard, OrderCardSkeleton } from '@/features/account/components';
import { useOrders } from '@/features/account/hooks';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/cn';
import { pluralize } from '@/lib/format';
import { t } from '@/lib/i18n';

export default function OrdersPage() {
  useDocumentTitle(t('My orders'));
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, isPending, isError, refetch, isPlaceholderData } = useOrders(page);

  const changePage = (next: number) => {
    setParams(next > 1 ? { page: String(next) } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      <AccountPageHeader
        title={t('Orders')}
        description={data && data.total > 0 ? t('You’ve placed {count} with us.', { count: pluralize(data.total, 'order') }) : t('Track, review and manage your purchases.')}
      />
      {isPending ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <OrderCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <ErrorState title={t('We couldn’t load your orders')} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          className="rounded-2xl border border-dashed border-slate-200"
          image="/images/banners/empty-cart.svg"
          title={t('No orders yet')}
          description={t('Once you place an order, you’ll be able to track it here.')}
          action={
            <ButtonLink to="/shop" size="lg">
              <Package className="size-4" /> {t('Start shopping')}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className={cn('space-y-4 transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
            {data.items.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={changePage} className="mt-8" />
        </>
      )}
    </div>
  );
}
