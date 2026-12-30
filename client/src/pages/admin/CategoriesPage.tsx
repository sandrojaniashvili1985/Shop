import { zodResolver } from '@hookform/resolvers/zod';
import { CornerDownRight, FolderPlus, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';
import { adminCategorySchema, type Category, slugify } from '@shop/shared';
import { Badge, Button, ConfirmDialog, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui';
import { PageHeader, Thumb } from '@/features/admin/components/AdminUI';
import { DataTable, TableEmpty, type Column } from '@/features/admin/components/DataTable';
import { SingleImageField } from '@/features/admin/components/ImageUploader';
import { applyServerErrors } from '@/features/admin/formUtils';
import { useAdminCategories, useDeleteCategory, useSaveCategory } from '@/features/admin/hooks';
import { categoryOptionLabel, descendantIds, flattenCategoryTree, type FlatCategory } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { formatNumber, pluralize } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

type FormInput = z.input<typeof adminCategorySchema>;
type FormOutput = z.output<typeof adminCategorySchema>;

type EditorState = { mode: 'create'; parentId: string | null } | { mode: 'edit'; category: Category } | null;

function CategoryFormModal({ state, categories, onClose }: { state: Exclude<EditorState, null>; categories: Category[]; onClose: () => void }) {
  const formId = useId();
  const save = useSaveCategory();
  const editing = state.mode === 'edit' ? state.category : null;
  const siblings = categories.filter((c) => c.parentId === (state.mode === 'create' ? state.parentId : editing?.parentId ?? null));

  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(adminCategorySchema),
    defaultValues: editing
      ? {
          name: editing.name,
          slug: editing.slug,
          description: editing.description ?? '',
          nameKa: editing.nameKa ?? '',
          descriptionKa: editing.descriptionKa ?? '',
          image: editing.image ?? '',
          parentId: editing.parentId,
          sortOrder: editing.sortOrder,
        }
      : {
          name: '',
          slug: '',
          description: '',
          nameKa: '',
          descriptionKa: '',
          image: '',
          parentId: state.mode === 'create' ? state.parentId : null,
          sortOrder: siblings.length ? Math.max(...siblings.map((s) => s.sortOrder)) + 1 : 0,
        },
  });

  const excluded = editing ? descendantIds(categories, editing.id) : new Set<string>();
  const parentOptions = flattenCategoryTree(categories).filter((c) => !excluded.has(c.id));
  const name = watch('name');

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: editing?.id, body: { ...values, parentId: values.parentId || null } });
      onClose();
    } catch (error) {
      applyServerErrors(error, setError, t('Could not save the category'));
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={editing ? t('Edit category') : t('New category')}
      description={editing ? t('Update “{name}”', { name: editing.name }) : t('Categories organise products in the store navigation.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            {editing ? t('Save changes') : t('Create category')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={t('Name')} required data-autofocus error={errors.name?.message} {...register('name')} />
          <Input
            label={t('Slug')}
            placeholder={slugify(name ?? '') || t('auto-generated')}
            error={errors.slug?.message}
            hint={t('Leave blank to generate from the name.')}
            {...register('slug')}
          />
        </div>
        <Textarea label={t('Description')} rows={3} error={errors.description?.message} {...register('description')} />
        <Input label={t('Name in Georgian')} lang="ka" error={errors.nameKa?.message} {...register('nameKa')} />
        <Textarea label={t('Description in Georgian')} lang="ka" rows={2} error={errors.descriptionKa?.message} {...register('descriptionKa')} />
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <Select
            label={t('Parent category')}
            error={errors.parentId?.message}
            hint={editing ? t('A category can’t be moved under itself or its subcategories.') : undefined}
            {...register('parentId', { setValueAs: (v: string | null | undefined) => v || null })}
          >
            <option value="">{t('— None (top level) —')}</option>
            {parentOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {categoryOptionLabel(c)}
              </option>
            ))}
          </Select>
          <Input
            label={t('Sort order')}
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            error={errors.sortOrder?.message}
            {...register('sortOrder', { valueAsNumber: true })}
          />
        </div>
        <Controller
          control={control}
          name="image"
          render={({ field, fieldState }) => (
            <SingleImageField label={t('Image')} value={field.value ?? ''} onChange={field.onChange} error={fieldState.error?.message} />
          )}
        />
      </form>
    </Modal>
  );
}

export default function CategoriesPage() {
  useDocumentTitle(t('Categories · Admin'));
  const { data: categories, isLoading, error, refetch } = useAdminCategories();
  const deleteCategory = useDeleteCategory();
  const [editor, setEditor] = useState<EditorState>(null);
  const [toDelete, setToDelete] = useState<FlatCategory | null>(null);

  const rows = categories ? flattenCategoryTree(categories) : undefined;
  const childCount = (id: string) => categories?.filter((c) => c.parentId === id).length ?? 0;

  const columns: Column<FlatCategory>[] = [
    {
      key: 'name',
      header: t('Category'),
      skeleton: (
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-lg" />
          <Skeleton className="h-4 w-36 rounded" />
        </div>
      ),
      cell: (c) => (
        <div className="flex items-center gap-3" style={{ paddingLeft: c.depth * 28 }}>
          {c.depth > 0 && <CornerDownRight className="size-4 shrink-0 text-slate-300" aria-hidden />}
          <Thumb src={c.image} className="size-10" />
          <div className="min-w-0">
            <p className={c.depth === 0 ? 'truncate font-semibold text-slate-900' : 'truncate font-medium text-slate-800'}>{c.name}</p>
            <p className="truncate text-xs text-slate-500">/{c.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'products',
      header: t('Products'),
      align: 'right',
      cell: (c) =>
        c.productCount ? (
          <Link to={`/admin/products?category=${c.slug}`} className="font-medium tabular-nums text-slate-700 hover:text-brand-600">
            {formatNumber(c.productCount)}
          </Link>
        ) : (
          <span className="tabular-nums text-slate-400">0</span>
        ),
    },
    {
      key: 'sub',
      header: t('Subcategories'),
      align: 'right',
      cell: (c) => <span className="tabular-nums text-slate-500">{childCount(c.id)}</span>,
    },
    { key: 'sort', header: t('Order'), align: 'right', cell: (c) => <span className="tabular-nums text-slate-500">{c.sortOrder}</span> },
    {
      key: 'level',
      header: t('Level'),
      cell: (c) => <Badge tone={c.depth === 0 ? 'brand' : 'neutral'}>{c.depth === 0 ? t('Top level') : t('Level {depth}', { depth: c.depth + 1 })}</Badge>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">{t('Actions')}</span>,
      align: 'right',
      skeleton: <Skeleton className="ml-auto h-8 w-24 rounded-lg" />,
      cell: (c) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setEditor({ mode: 'create', parentId: c.id })}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={t('Add subcategory to {name}', { name: c.name })}
            title={t('Add subcategory')}
          >
            <FolderPlus className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditor({ mode: 'edit', category: c })}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={t('Edit {name}', { name: c.name })}
            title={t('Edit')}
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setToDelete(c)}
            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            aria-label={t('Delete {name}', { name: c.name })}
            title={t('Delete')}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ),
    },
  ];

  const blockedReason =
    toDelete && (toDelete.productCount ?? 0) > 0
      ? t('It still has {count}. Move or delete them first.', { count: pluralize(toDelete.productCount ?? 0, 'product') })
      : toDelete && childCount(toDelete.id) > 0
        ? t('It has {count}. Delete or move them first.', { count: pluralize(childCount(toDelete.id), 'subcategory', 'subcategories') })
        : null;

  return (
    <>
      <PageHeader
        title={t('Categories')}
        description={categories ? t('{count} · organised as a tree', { count: pluralize(categories.length, 'category', 'categories') }) : t('Organise your catalog')}
        actions={
          <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditor({ mode: 'create', parentId: null })}>
            {t('Add category')}
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(c) => c.id}
        loading={isLoading}
        error={error}
        onRetry={() => refetch()}
        minWidth={820}
        caption={t('Category tree')}
        rowClassName={(c) => (c.depth === 0 ? 'bg-white' : 'bg-slate-50/40')}
        empty={
          <TableEmpty
            icon={<FolderTree className="size-5" />}
            title={t('No categories yet')}
            description={t('Create your first category to start organising products.')}
            action={
              <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditor({ mode: 'create', parentId: null })}>
                {t('Add category')}
              </Button>
            }
          />
        }
      />

      {editor && categories && <CategoryFormModal state={editor} categories={categories} onClose={() => setEditor(null)} />}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t('Delete category?')}
        confirmLabel={t('Delete category')}
        loading={deleteCategory.isPending}
        onConfirm={() => toDelete && deleteCategory.mutate({ id: toDelete.id, name: toDelete.name }, { onSuccess: () => setToDelete(null) })}
        message={
          <div className="space-y-2">
            <p>
              {tx('{span} will be permanently deleted.', { span: <span className="font-semibold text-slate-900">{toDelete?.path}</span> })}
            </p>
            {blockedReason && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800 ring-1 ring-inset ring-amber-200">
                {t('This will likely fail: {blockedReason}', { blockedReason })}
              </p>
            )}
          </div>
        }
      />
    </>
  );
}
