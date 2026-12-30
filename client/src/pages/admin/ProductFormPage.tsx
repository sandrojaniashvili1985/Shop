import { PackageX } from 'lucide-react';
import { useParams } from 'react-router';
import { getErrorStatus } from '@/api/client';
import { ButtonLink, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AdminCard } from '@/features/admin/components/AdminUI';
import { ProductForm } from '@/features/admin/components/ProductForm';
import { useAdminProduct } from '@/features/admin/hooks';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label={t('Loading product')}>
      <Skeleton className="mb-3 h-4 w-20 rounded" />
      <Skeleton className="mb-8 h-8 w-72 rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {[4, 2, 2].map((rows, i) => (
            <AdminCard key={i}>
              <Skeleton className="mb-5 h-5 w-40 rounded" />
              <div className="space-y-4">
                {Array.from({ length: rows }, (_, j) => (
                  <Skeleton key={j} className="h-11 w-full rounded-xl" />
                ))}
              </div>
            </AdminCard>
          ))}
        </div>
        <div className="space-y-6">
          {[2, 2, 1].map((rows, i) => (
            <AdminCard key={i}>
              <Skeleton className="mb-5 h-5 w-28 rounded" />
              <div className="space-y-4">
                {Array.from({ length: rows }, (_, j) => (
                  <Skeleton key={j} className="h-11 w-full rounded-xl" />
                ))}
              </div>
            </AdminCard>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading, error, refetch } = useAdminProduct(id);
  useDocumentTitle(id ? (product ? t('Edit {name} · Admin', { name: product.name }) : t('Edit product · Admin')) : t('Add product · Admin'));

  if (!id) return <ProductForm key="new" />;
  if (isLoading) return <FormSkeleton />;
  if (!product) {
    if (getErrorStatus(error) === 404)
      return (
        <EmptyState
          icon={<PackageX className="size-7" />}
          title={t('Product not found')}
          description={t('This product doesn’t exist or has been permanently deleted.')}
          action={<ButtonLink to="/admin/products">{t('Back to products')}</ButtonLink>}
        />
      );
    return <ErrorState title={t('Couldn’t load product')} onRetry={() => refetch()} />;
  }
  return <ProductForm key={product.id} product={product} />;
}
