import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { adminBrandSchema, type Brand } from '@shop/shared';
import { Button, ConfirmDialog, EmptyState, ErrorState, Input, Modal, Skeleton } from '@/components/ui';
import { PageHeader } from '@/features/admin/components/AdminUI';
import { SingleImageField } from '@/features/admin/components/ImageUploader';
import { ListToolbar, SearchInput } from '@/features/admin/components/ListToolbar';
import { applyServerErrors } from '@/features/admin/formUtils';
import { useAdminBrands, useDeleteBrand, useSaveBrand } from '@/features/admin/hooks';
import { useDocumentTitle } from '@/hooks';
import { pluralize } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

type FormInput = z.input<typeof adminBrandSchema>;
type FormOutput = z.output<typeof adminBrandSchema>;

function BrandFormModal({ brand, onClose }: { brand: Brand | null; onClose: () => void }) {
  const formId = useId();
  const save = useSaveBrand();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(adminBrandSchema),
    defaultValues: { name: brand?.name ?? '', logo: brand?.logo ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: brand?.id, body: values });
      onClose();
    } catch (error) {
      applyServerErrors(error, setError, t('Could not save the brand'));
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={brand ? t('Edit brand') : t('New brand')}
      description={brand ? t('Update “{name}”', { name: brand.name }) : t('The slug is generated automatically from the name.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            {brand ? t('Save changes') : t('Create brand')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-5">
        <Input label={t('Name')} required data-autofocus error={errors.name?.message} {...register('name')} />
        <Controller
          control={control}
          name="logo"
          render={({ field, fieldState }) => (
            <SingleImageField label={t('Logo')} value={field.value ?? ''} onChange={field.onChange} error={fieldState.error?.message} />
          )}
        />
      </form>
    </Modal>
  );
}

export default function BrandsPage() {
  useDocumentTitle(t('Brands · Admin'));
  const { data: brands, isLoading, error, refetch } = useAdminBrands();
  const deleteBrand = useDeleteBrand();
  const [editing, setEditing] = useState<Brand | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Brand | null>(null);
  const [query, setQuery] = useState('');

  const filtered = (brands ?? [])
    .filter((b) => b.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        title={t('Brands')}
        description={brands ? t('{count} in your catalog', { count: pluralize(brands.length, 'brand') }) : t('Manage brands')}
        actions={
          <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            {t('Add brand')}
          </Button>
        }
      />

      <ListToolbar>
        <SearchInput value={query} onChange={setQuery} placeholder={t('Search brands…')} label={t('Search brands')} delay={150} />
      </ListToolbar>

      {error && !brands ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
              <Skeleton className="size-14 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-28 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <EmptyState
            icon={<Tag className="size-7" />}
            title={query ? t('No brands match your search') : t('No brands yet')}
            description={query ? t('Try a different name.') : t('Add the brands you sell to assign them to products.')}
            action={
              !query && (
                <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
                  {t('Add brand')}
                </Button>
              )
            }
          />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((brand) => (
            <li
              key={brand.id}
              className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-card"
            >
              <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 p-1.5">
                {brand.logo ? (
                  <img src={brand.logo} alt="" className="size-full object-contain" loading="lazy" />
                ) : (
                  <span className="text-lg font-bold text-slate-400">{brand.name.charAt(0)}</span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{brand.name}</p>
                <p className="text-sm text-slate-500">
                  {pluralize(brand.productCount ?? 0, 'product')} · /{brand.slug}
                </p>
              </div>
              <div className="flex shrink-0 gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => setEditing(brand)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label={t('Edit {name}', { name: brand.name })}
                  title={t('Edit')}
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setToDelete(brand)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  aria-label={t('Delete {name}', { name: brand.name })}
                  title={t('Delete')}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && <BrandFormModal brand={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t('Delete brand?')}
        confirmLabel={t('Delete brand')}
        loading={deleteBrand.isPending}
        onConfirm={() => toDelete && deleteBrand.mutate({ id: toDelete.id, name: toDelete.name }, { onSuccess: () => setToDelete(null) })}
        message={
          <div className="space-y-2">
            <p>
              {tx('{span} will be permanently deleted.', { span: <span className="font-semibold text-slate-900">{toDelete?.name}</span> })}
            </p>
            {(toDelete?.productCount ?? 0) > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800 ring-1 ring-inset ring-amber-200">
                {t('This brand still has {count}. Reassign or delete them first — brands with products can’t be deleted.', { count: pluralize(toDelete?.productCount ?? 0, 'product') })}
              </p>
            )}
          </div>
        }
      />
    </>
  );
}
