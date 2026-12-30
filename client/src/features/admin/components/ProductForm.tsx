import { zodResolver } from '@hookform/resolvers/zod';
import { ExternalLink, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useBlocker, useNavigate } from 'react-router';
import type { z } from 'zod';
import { adminProductSchema, discountPercent, type AdminProductDetail, type AdminProductInput, slugify } from '@shop/shared';
import { Badge, Button, ButtonLink, ConfirmDialog, Input, Select, Textarea } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';
import { applyServerErrors } from '../formUtils';
import { useAdminBrands, useAdminCategories, useDeleteProduct, useSaveProduct } from '../hooks';
import { categoryOptionLabel, emptyToNull, flattenCategoryTree } from '../utils';
import { AdminCard, PageHeader, Switch } from './AdminUI';
import { ImageUploader } from './ImageUploader';

type FormInput = z.input<typeof adminProductSchema>;
type FormOutput = z.output<typeof adminProductSchema>;

const EMPTY_VALUES: Partial<FormInput> = {
  name: '',
  slug: '',
  shortDescription: '',
  description: '',
  nameKa: '',
  shortDescriptionKa: '',
  descriptionKa: '',
  compareAtPrice: null,
  stock: 0,
  categoryId: '',
  brandId: '',
  isActive: true,
  isFeatured: false,
  images: [],
  specs: [],
  variants: [],
};

function toFormValues(p: AdminProductDetail): FormInput {
  return {
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription ?? '',
    description: p.description,
    nameKa: p.nameKa ?? '',
    shortDescriptionKa: p.shortDescriptionKa ?? '',
    descriptionKa: p.descriptionKa ?? '',
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    stock: p.stock,
    categoryId: p.categoryId,
    brandId: p.brandId,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    images: p.images.map((i) => i.url),
    specs: p.specs.map((s) => ({ key: s.key, value: s.value })),
    variants: p.variants.map((v) => ({ id: v.id, color: v.color ?? '', colorHex: v.colorHex ?? '', size: v.size ?? '', stock: v.stock })),
  };
}

const finite = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

export function ProductForm({ product }: { product?: AdminProductDetail }) {
  const isEdit = !!product;
  const navigate = useNavigate();
  const save = useSaveProduct();
  const deleteProduct = useDeleteProduct();
  const { data: categories, isLoading: categoriesLoading } = useAdminCategories();
  const { data: brands, isLoading: brandsLoading } = useAdminBrands();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const allowNavigation = useRef(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    getValues,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(adminProductSchema),
    defaultValues: product ? toFormValues(product) : EMPTY_VALUES,
  });

  const specs = useFieldArray({ control, name: 'specs' });
  const variants = useFieldArray({ control, name: 'variants', keyName: 'fieldKey' });

  const [name, price, compareAtPrice, watchedVariants] = useWatch({ control, name: ['name', 'price', 'compareAtPrice', 'variants'] });
  const hasVariants = (watchedVariants?.length ?? 0) > 0;
  const variantStock = (watchedVariants ?? []).reduce((sum, v) => sum + finite(v?.stock), 0);
  const discount = discountPercent(finite(price), compareAtPrice ?? null);
  const compareTooLow = compareAtPrice != null && finite(price) > 0 && compareAtPrice <= finite(price);

  useEffect(() => {
    if (hasVariants) setValue('stock', variantStock, { shouldValidate: false });
  }, [hasVariants, variantStock, setValue]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !allowNavigation.current && isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const flatCategories = flattenCategoryTree(categories ?? []);

  const onValid = async (values: FormOutput) => {
    const body: AdminProductInput = {
      ...values,
      compareAtPrice: values.compareAtPrice ?? null,
      stock: values.variants.length ? values.variants.reduce((s, v) => s + v.stock, 0) : values.stock,
      variants: values.variants.map((v) => ({ ...v, id: v.id || undefined })),
    };
    try {
      const saved = await save.mutateAsync({ id: product?.id, body });
      reset(toFormValues(saved));
      if (!isEdit) {
        allowNavigation.current = true;
        navigate(`/admin/products/${saved.id}`, { replace: true });
      }
    } catch (error) {
      applyServerErrors(error, setError, t('Could not save the product'));
    }
  };

  const onInvalid = () => toast.error(t('Please fix the highlighted fields'));

  const onDelete = () => {
    if (!product) return;
    deleteProduct.mutate(
      { id: product.id, name: product.name },
      {
        onSuccess: () => {
          allowNavigation.current = true;
          navigate('/admin/products');
        },
      },
    );
  };

  return (
    <>
      <PageHeader
        back={{ to: '/admin/products', label: t('Products') }}
        title={isEdit ? product.name : t('Add product')}
        description={isEdit ? t('Update product details, media, pricing and inventory.') : t('Create a new product for your catalog.')}
        meta={isEdit && !product.isActive ? <Badge>{t('Inactive')}</Badge> : undefined}
        actions={
          isEdit && (
            <>
              {product.isActive && (
                <ButtonLink to={`/product/${product.slug}`} target="_blank" rel="noreferrer" variant="outline" size="sm">
                  <ExternalLink className="size-4" /> {t('View in store')}
                </ButtonLink>
              )}
              <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" leftIcon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>
                {t('Delete')}
              </Button>
            </>
          )
        }
      />

      <form onSubmit={handleSubmit(onValid, onInvalid)} noValidate aria-label={isEdit ? t('Edit product') : t('Create product')}>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <AdminCard title={t('Basic information')}>
              <div className="space-y-5">
                <Input label={t('Product name')} required placeholder={t('e.g. Aurora Wireless Headphones')} error={errors.name?.message} {...register('name')} />
                <Input
                  label={t('URL slug')}
                  placeholder={slugify(name ?? '') || t('auto-generated-from-name')}
                  error={errors.slug?.message}
                  hint={t('Leave blank to generate it automatically from the name. Lowercase letters, numbers and dashes.')}
                  leftIcon={<span className="text-xs font-medium">/product/</span>}
                  className="pl-[4.75rem] pr-28"
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setValue('slug', slugify(getValues('name') ?? ''), { shouldDirty: true, shouldValidate: true })}
                      disabled={!name?.trim()}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-brand-600 hover:bg-brand-50 disabled:text-slate-400 disabled:hover:bg-transparent"
                      title={t('Generate from name')}
                    >
                      <Sparkles className="size-3.5" aria-hidden /> {t('From name')}
                    </button>
                  }
                  {...register('slug')}
                />
                <Textarea
                  label={t('Short description')}
                  rows={2}
                  placeholder={t('One or two sentences shown on product cards and search results')}
                  error={errors.shortDescription?.message}
                  hint={t('Up to 300 characters.')}
                  {...register('shortDescription')}
                />
                <Textarea
                  label={t('Description')}
                  required
                  rows={7}
                  placeholder={t('Describe the product, its materials, features and what makes it special…')}
                  error={errors.description?.message}
                  {...register('description')}
                />
              </div>
            </AdminCard>

            <AdminCard title={t('Georgian version')} description={t('Shown to visitors who read the site in Georgian. Empty fields show the main text instead.')}>
              <div className="space-y-5">
                <Input label={t('Name in Georgian')} lang="ka" error={errors.nameKa?.message} {...register('nameKa')} />
                <Textarea
                  label={t('Short description in Georgian')}
                  lang="ka"
                  rows={2}
                  error={errors.shortDescriptionKa?.message}
                  {...register('shortDescriptionKa')}
                />
                <Textarea label={t('Description in Georgian')} lang="ka" rows={7} error={errors.descriptionKa?.message} {...register('descriptionKa')} />
              </div>
            </AdminCard>

            <AdminCard title={t('Media')} description={t('Upload up to 10 images. The first image is used as the cover.')}>
              <Controller
                control={control}
                name="images"
                render={({ field, fieldState }) => (
                  <ImageUploader value={field.value ?? []} onChange={field.onChange} error={fieldState.error?.message ?? errors.images?.root?.message} />
                )}
              />
            </AdminCard>

            <AdminCard title={t('Pricing')}>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label={t('Price')}
                  required
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  leftIcon={<span className="text-sm">₾</span>}
                  error={errors.price?.message}
                  {...register('price', { valueAsNumber: true })}
                />
                <Input
                  label={t('Compare-at price')}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder={t('Optional')}
                  leftIcon={<span className="text-sm">₾</span>}
                  error={errors.compareAtPrice?.message}
                  hint={compareTooLow ? undefined : t('Original price, shown crossed out when higher than the price.')}
                  {...register('compareAtPrice', { setValueAs: emptyToNull })}
                />
              </div>
              <div className="mt-4" aria-live="polite">
                {discount > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
                    <Badge tone="sale">-{discount}%</Badge>
                    {tx('Customers save {strong} on this product.', { strong: <strong>{formatPrice((compareAtPrice ?? 0) - finite(price))}</strong> })}
                  </div>
                ) : compareTooLow ? (
                  <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 ring-1 ring-inset ring-amber-200">
                    {t('Compare-at price should be higher than the price to show a discount.')}
                  </p>
                ) : null}
              </div>
            </AdminCard>

            <AdminCard
              title={t('Variants')}
              description={t('Add colors and sizes. When variants exist, total stock is the sum of variant stock.')}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="size-4" />}
                  onClick={() => variants.append({ color: '', colorHex: '', size: '', stock: 0 })}
                  disabled={variants.fields.length >= 50}
                >
                  {t('Add variant')}
                </Button>
              }
            >
              {variants.fields.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                  {t('This product has no variants. Add one if it comes in different colors or sizes.')}
                </p>
              ) : (
                <ul className="space-y-3">
                  {variants.fields.map((field, i) => {
                    const rowErrors = errors.variants?.[i];
                    return (
                      <li key={field.fieldKey} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
                        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.7fr)_auto] sm:items-start">
                          <Input label={t('Color')} placeholder={t('e.g. Midnight')} error={rowErrors?.color?.message} {...register(`variants.${i}.color`)} />
                          <Controller
                            control={control}
                            name={`variants.${i}.colorHex`}
                            render={({ field: hex, fieldState }) => (
                              <div>
                                <Input
                                  label={t('Color hex')}
                                  placeholder="#1E293B"
                                  value={hex.value ?? ''}
                                  onChange={(e) => hex.onChange(e.target.value)}
                                  onBlur={hex.onBlur}
                                  ref={hex.ref}
                                  error={fieldState.error?.message}
                                  className="pl-12"
                                  leftIcon={
                                    <input
                                      type="color"
                                      value={/^#[0-9a-fA-F]{6}$/.test(hex.value ?? '') ? hex.value! : '#000000'}
                                      onChange={(e) => hex.onChange(e.target.value)}
                                      aria-label={t('Pick color for variant {i}', { i: i + 1 })}
                                      className="pointer-events-auto -ml-1 size-7 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
                                    />
                                  }
                                />
                              </div>
                            )}
                          />
                          <Input label={t('Size')} placeholder="e.g. M" error={rowErrors?.size?.message} {...register(`variants.${i}.size`)} />
                          <Input
                            label={t('Stock')}
                            type="number"
                            inputMode="numeric"
                            min="0"
                            step="1"
                            error={rowErrors?.stock && (rowErrors.stock.type === 'invalid_type' ? t('Enter stock') : rowErrors.stock.message)}
                            {...register(`variants.${i}.stock`, { valueAsNumber: true })}
                          />
                          <div className="flex justify-end sm:pt-7">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              onClick={() => variants.remove(i)}
                              aria-label={t('Remove variant {i}', { i: i + 1 })}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </AdminCard>

            <AdminCard
              title={t('Specifications')}
              description={t('Technical details shown in the product’s specifications tab.')}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="size-4" />}
                  onClick={() => specs.append({ key: '', value: '' })}
                  disabled={specs.fields.length >= 30}
                >
                  {t('Add row')}
                </Button>
              }
            >
              {specs.fields.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                  {t('No specifications yet — e.g. “Material: Aluminium” or “Battery life: 30 hours”.')}
                </p>
              ) : (
                <ul className="space-y-3">
                  {specs.fields.map((field, i) => (
                    <li key={field.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] items-start gap-2 sm:gap-3">
                      <Input
                        aria-label={t('Specification {i} name', { i: i + 1 })}
                        placeholder={t('Name')}
                        error={errors.specs?.[i]?.key?.message}
                        {...register(`specs.${i}.key`)}
                      />
                      <Input
                        aria-label={t('Specification {i} value', { i: i + 1 })}
                        placeholder={t('Value')}
                        error={errors.specs?.[i]?.value?.message}
                        {...register(`specs.${i}.value`)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        onClick={() => specs.remove(i)}
                        aria-label={t('Remove specification {i}', { i: i + 1 })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </AdminCard>
          </div>

          <div className="space-y-6">
            <AdminCard title={t('Visibility')}>
              <div className="space-y-5">
                <Controller
                  control={control}
                  name="isActive"
                  render={({ field }) => (
                    <Switch checked={!!field.value} onChange={field.onChange} label={t('Active')} description={t('Visible and purchasable in the store.')} />
                  )}
                />
                <Controller
                  control={control}
                  name="isFeatured"
                  render={({ field }) => (
                    <Switch checked={!!field.value} onChange={field.onChange} label={t('Featured')} description={t('Highlighted in recommendations on the home page.')} />
                  )}
                />
              </div>
            </AdminCard>

            <AdminCard title={t('Organization')}>
              <div className="space-y-5">
                {/* Selects are registered only once their options exist so the DOM reflects the stored value. */}
                {categoriesLoading ? (
                  <Select label={t('Category')} required disabled options={[{ value: '', label: t('Loading categories…') }]} />
                ) : (
                  <Select label={t('Category')} required error={errors.categoryId?.message} {...register('categoryId')}>
                    <option value="">{t('Select a category')}</option>
                    {flatCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryOptionLabel(c)}
                      </option>
                    ))}
                  </Select>
                )}
                {brandsLoading ? (
                  <Select label={t('Brand')} required disabled options={[{ value: '', label: t('Loading brands…') }]} />
                ) : (
                  <Select label={t('Brand')} required error={errors.brandId?.message} {...register('brandId')}>
                    <option value="">{t('Select a brand')}</option>
                    {[...(brands ?? [])]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </Select>
                )}
              </div>
            </AdminCard>

            <AdminCard title={t('Inventory')}>
              {hasVariants ? (
                <Input label={t('Stock')} type="number" value={variantStock} disabled readOnly hint={t('Calculated automatically as the sum of variant stock.')} />
              ) : (
                <Input
                  label={t('Stock')}
                  required
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  error={errors.stock?.message}
                  hint={t('Units available for sale.')}
                  {...register('stock', { valueAsNumber: true })}
                />
              )}
            </AdminCard>
          </div>
        </div>

        <div className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-slate-500" aria-live="polite">
              {isDirty ? (
                <>
                  <span className="size-2 rounded-full bg-amber-500" aria-hidden /> {t('Unsaved changes')}
                </>
              ) : isEdit ? (
                <>
                  <span className="size-2 rounded-full bg-emerald-500" aria-hidden /> {t('All changes saved')}
                </>
              ) : (
                <span className="hidden sm:inline">{t('Fill in the details and save to publish.')}</span>
              )}
            </p>
            <div className="flex gap-2">
              <ButtonLink to="/admin/products" variant="outline" size="sm">
                {t('Cancel')}
              </ButtonLink>
              <Button type="submit" size="sm" loading={isSubmitting} disabled={isEdit && !isDirty}>
                {isEdit ? t('Save changes') : t('Create product')}
              </Button>
            </div>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        title={t('Discard unsaved changes?')}
        message={t('You have unsaved changes to this product. If you leave now, they will be lost.')}
        confirmLabel={t('Discard changes')}
      />

      {isEdit && (
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={onDelete}
          loading={deleteProduct.isPending}
          title={t('Delete product?')}
          confirmLabel={t('Delete product')}
          message={
            <div className="space-y-2">
              <p>
                {tx('{span} will be removed from your catalog.', { span: <span className="font-semibold text-slate-900">{product.name}</span> })}
              </p>
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800 ring-1 ring-inset ring-amber-200">
                {tx('If it appears in past orders it will be {strong} instead of permanently deleted, so order history stays intact.', { strong: <strong>{t('deactivated')}</strong> })}
              </p>
            </div>
          }
        />
      )}
    </>
  );
}
