import { Package, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminProductRow } from '@shop/shared';
import { Button, ButtonLink, ConfirmDialog, Price, Skeleton } from '@/components/ui';
import { PageHeader, Thumb } from '@/features/admin/components/AdminUI';
import { DataTable, TableEmpty, TableFooter, type Column } from '@/features/admin/components/DataTable';
import { FilterSelect, ListToolbar, SearchInput } from '@/features/admin/components/ListToolbar';
import { ActiveBadge, StockBadge } from '@/features/admin/components/StatusBadge';
import { useAdminCategories, useAdminProducts, useDeleteProduct, useListParams } from '@/features/admin/hooks';
import { categoryOptionLabel, flattenCategoryTree } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { formatNumber } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

const STATUS_OPTIONS = [
  { value: '', label: t('All statuses') },
  { value: 'active', label: t('Active') },
  { value: 'inactive', label: t('Inactive') },
  { value: 'lowstock', label: t('Low stock') },
  { value: 'outofstock', label: t('Out of stock') },
];

export default function ProductsPage() {
  useDocumentTitle(t('Products · Admin'));
  const list = useListParams(['category', 'status'] as const);
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useAdminProducts(list.params);
  const { data: categories } = useAdminCategories();
  const deleteProduct = useDeleteProduct();
  const [toDelete, setToDelete] = useState<AdminProductRow | null>(null);

  const categoryOptions = [
    { value: '', label: t('All categories') },
    ...flattenCategoryTree(categories ?? []).map((c) => ({ value: c.slug, label: categoryOptionLabel(c) })),
  ];
  const hasFilters = !!(list.q || list.filters.category || list.filters.status);

  const columns: Column<AdminProductRow>[] = [
    {
      key: 'product',
      header: t('Product'),
      skeleton: (
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-40 rounded" />
            <Skeleton className="h-3 w-24 rounded" />
          </div>
        </div>
      ),
      cell: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <Thumb src={p.image} />
          <div className="min-w-0 max-w-[18rem]">
            <Link to={`/admin/products/${p.id}`} className="block truncate font-semibold text-slate-900 hover:text-brand-600">
              {p.name}
            </Link>
            <p className="flex items-center gap-1.5 truncate text-xs text-slate-500">
              {p.isFeatured && (
                <span className="inline-flex items-center gap-0.5 font-medium text-amber-600">
                  <Star className="size-3" fill="currentColor" aria-hidden /> {t('Featured ·')}
                </span>
              )}
              /{p.slug}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'category', header: t('Category'), cell: (p) => <span className="whitespace-nowrap">{p.category}</span> },
    { key: 'brand', header: t('Brand'), cell: (p) => <span className="whitespace-nowrap">{p.brand}</span> },
    {
      key: 'price',
      header: t('Price'),
      align: 'right',
      cell: (p) => <Price price={p.price} compareAtPrice={p.compareAtPrice} size="sm" className="justify-end" />,
    },
    { key: 'stock', header: t('Stock'), align: 'right', cell: (p) => <StockBadge stock={p.stock} /> },
    { key: 'status', header: t('Status'), cell: (p) => <ActiveBadge active={p.isActive} /> },
    { key: 'sold', header: t('Sold'), align: 'right', cell: (p) => <span className="tabular-nums">{formatNumber(p.soldCount)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">{t('Actions')}</span>,
      align: 'right',
      skeleton: <Skeleton className="ml-auto h-8 w-16 rounded-lg" />,
      cell: (p) => (
        <div className="flex justify-end gap-1">
          <Link
            to={`/admin/products/${p.id}`}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label={t('Edit {name}', { name: p.name })}
            title={t('Edit')}
          >
            <Pencil className="size-4" />
          </Link>
          <button
            type="button"
            onClick={() => setToDelete(p)}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
            aria-label={t('Delete {name}', { name: p.name })}
            title={t('Delete')}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('Products')}
        description={data ? t('{total} products in your catalog', { total: formatNumber(data.total) }) : t('Manage your catalog')}
        actions={
          <ButtonLink to="/admin/products/new" size="sm">
            <Plus className="size-4" /> {t('Add product')}
          </ButtonLink>
        }
      />

      <ListToolbar>
        <SearchInput value={list.q} onChange={list.setQ} placeholder={t('Search products…')} label={t('Search products')} />
        <FilterSelect label={t('Filter by category')} value={list.filters.category} onChange={(v) => list.setFilter('category', v)} options={categoryOptions} />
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
        rowKey={(p) => p.id}
        loading={isLoading}
        fetching={isFetching && isPlaceholderData}
        error={error}
        onRetry={() => refetch()}
        minWidth={980}
        caption={t('Products')}
        rowClassName={(p) => (p.isActive ? undefined : 'bg-slate-50/50 [&_td]:text-slate-500')}
        empty={
          <TableEmpty
            icon={<Package className="size-5" />}
            title={hasFilters ? t('No products match your filters') : t('No products yet')}
            description={hasFilters ? t('Try a different search or clear the filters.') : t('Add your first product to start selling.')}
            action={
              hasFilters ? (
                <Button variant="outline" size="sm" onClick={list.reset}>
                  {t('Clear filters')}
                </Button>
              ) : (
                <ButtonLink to="/admin/products/new" size="sm">
                  <Plus className="size-4" /> {t('Add product')}
                </ButtonLink>
              )
            }
          />
        }
        footer={
          data && (
            <TableFooter page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={list.setPage} />
          )
        }
      />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t('Delete product?')}
        confirmLabel={t('Delete product')}
        loading={deleteProduct.isPending}
        onConfirm={() =>
          toDelete && deleteProduct.mutate({ id: toDelete.id, name: toDelete.name }, { onSuccess: () => setToDelete(null) })
        }
        message={
          <div className="space-y-2">
            <p>
              {tx('{span} will be removed from your catalog.', { span: <span className="font-semibold text-slate-900">{toDelete?.name}</span> })}
            </p>
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800 ring-1 ring-inset ring-amber-200">
              {tx('If this product appears in past orders it will be {strong} (hidden from the store) instead of permanently deleted, so order history stays intact.', { strong: <strong>{t('deactivated')}</strong> })}
            </p>
          </div>
        }
      />
    </>
  );
}
