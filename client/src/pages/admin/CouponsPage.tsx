import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { adminCouponSchema, COUPON_TYPES, type AdminCoupon, type CouponType } from '@shop/shared';
import { Badge, Button, ConfirmDialog, Input, Modal, Select, Skeleton } from '@/components/ui';
import { PageHeader, Switch } from '@/features/admin/components/AdminUI';
import { DataTable, TableEmpty, type Column } from '@/features/admin/components/DataTable';
import { ActiveBadge } from '@/features/admin/components/StatusBadge';
import { applyServerErrors } from '@/features/admin/formUtils';
import { useAdminCoupons, useDeleteCoupon, useSaveCoupon } from '@/features/admin/hooks';
import { dateInputToIso, emptyToNull, isoToDateInput } from '@/features/admin/utils';
import { useDocumentTitle } from '@/hooks';
import { formatDate, formatPrice, pluralize } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

type FormInput = z.input<typeof adminCouponSchema>;
type FormOutput = z.output<typeof adminCouponSchema>;

const TYPE_LABEL: Record<CouponType, string> = { PERCENT: t('Percentage'), FIXED: t('Fixed amount') };

const formatValue = (c: Pick<AdminCoupon, 'type' | 'value'>) => (c.type === 'PERCENT' ? `${c.value}%` : formatPrice(c.value));
const isExpired = (c: AdminCoupon) => !!c.expiresAt && new Date(c.expiresAt).getTime() < Date.now();

function CouponFormModal({ coupon, onClose }: { coupon: AdminCoupon | null; onClose: () => void }) {
  const formId = useId();
  const save = useSaveCoupon();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(adminCouponSchema),
    defaultValues: coupon
      ? {
          code: coupon.code,
          type: coupon.type,
          value: coupon.value,
          minSubtotal: coupon.minSubtotal,
          isActive: coupon.isActive,
          expiresAt: isoToDateInput(coupon.expiresAt),
        }
      : { code: '', type: 'PERCENT', minSubtotal: null, isActive: true, expiresAt: '' },
  });
  const type = useWatch({ control, name: 'type' });

  const onSubmit = handleSubmit(async (values) => {
    if (values.type === 'PERCENT' && values.value > 100) {
      setError('value', { message: t('Percentage can’t exceed 100%') });
      return;
    }
    try {
      await save.mutateAsync({
        id: coupon?.id,
        body: { ...values, minSubtotal: values.minSubtotal ?? null, expiresAt: dateInputToIso(values.expiresAt) },
      });
      onClose();
    } catch (error) {
      applyServerErrors(error, setError, t('Could not save the coupon'));
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={coupon ? t('Edit {code}', { code: coupon.code }) : t('New coupon')}
      description={t('Customers enter the code at checkout.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            {coupon ? t('Save changes') : t('Create coupon')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-5">
        <Input
          label={t('Code')}
          required
          data-autofocus
          placeholder={t('e.g. SPRING25')}
          autoComplete="off"
          className="font-mono uppercase tracking-wider"
          hint={t('3–30 characters: letters, numbers, dashes or underscores.')}
          error={errors.code?.message}
          {...register('code')}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            label={t('Type')}
            error={errors.type?.message}
            options={COUPON_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
            {...register('type')}
          />
          <Input
            label={t('Value')}
            required
            type="number"
            inputMode="decimal"
            min="0"
            step={type === 'PERCENT' ? '1' : '0.01'}
            leftIcon={type === 'FIXED' ? <span className="text-sm">₾</span> : undefined}
            rightSlot={type === 'PERCENT' ? <span className="pr-2.5 text-sm text-slate-400">%</span> : undefined}
            error={errors.value && (errors.value.type === 'invalid_type' ? t('Enter a value') : errors.value.message)}
            {...register('value', { valueAsNumber: true })}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label={t('Minimum subtotal')}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder={t('No minimum')}
            leftIcon={<span className="text-sm">₾</span>}
            error={errors.minSubtotal?.message}
            {...register('minSubtotal', { setValueAs: emptyToNull })}
          />
          <Input label={t('Expires on')} type="date" hint={t('Leave empty for no expiry.')} error={errors.expiresAt?.message} {...register('expiresAt')} />
        </div>
        <Controller
          control={control}
          name="isActive"
          render={({ field }) => (
            <Switch checked={!!field.value} onChange={field.onChange} label={t('Active')} description={t('Inactive coupons can’t be redeemed.')} />
          )}
        />
      </form>
    </Modal>
  );
}

export default function CouponsPage() {
  useDocumentTitle(t('Coupons · Admin'));
  const { data: coupons, isLoading, error, refetch } = useAdminCoupons();
  const deleteCoupon = useDeleteCoupon();
  const [editing, setEditing] = useState<AdminCoupon | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<AdminCoupon | null>(null);

  const columns: Column<AdminCoupon>[] = [
    {
      key: 'code',
      header: t('Code'),
      cell: (c) => (
        <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[13px] font-semibold tracking-wider text-slate-900">{c.code}</span>
      ),
    },
    { key: 'type', header: t('Type'), cell: (c) => <span className="whitespace-nowrap text-slate-600">{TYPE_LABEL[c.type]}</span> },
    { key: 'value', header: t('Value'), align: 'right', cell: (c) => <span className="font-semibold tabular-nums text-slate-900">{formatValue(c)}</span> },
    {
      key: 'min',
      header: t('Min. subtotal'),
      align: 'right',
      cell: (c) => (c.minSubtotal ? <span className="tabular-nums">{formatPrice(c.minSubtotal)}</span> : <span className="text-slate-400">—</span>),
    },
    {
      key: 'expires',
      header: t('Expires'),
      cell: (c) =>
        c.expiresAt ? (
          <span className="flex items-center gap-2 whitespace-nowrap">
            {formatDate(c.expiresAt)}
            {isExpired(c) && <Badge tone="danger">{t('Expired')}</Badge>}
          </span>
        ) : (
          <span className="text-slate-400">{t('Never')}</span>
        ),
    },
    { key: 'active', header: t('Status'), cell: (c) => <ActiveBadge active={c.isActive} /> },
    {
      key: 'usage',
      header: t('Used'),
      align: 'right',
      cell: (c) => <span className="tabular-nums text-slate-600">{pluralize(c.usageCount, 'time')}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">{t('Actions')}</span>,
      align: 'right',
      skeleton: <Skeleton className="ml-auto h-8 w-16 rounded-lg" />,
      cell: (c) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setEditing(c)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={t('Edit {code}', { code: c.code })}
            title={t('Edit')}
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setToDelete(c)}
            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            aria-label={t('Delete {code}', { code: c.code })}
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
        title={t('Coupons')}
        description={coupons ? t('{count} · {c} redeemable', { count: pluralize(coupons.length, 'coupon'), c: coupons.filter((c) => c.isActive && !isExpired(c)).length }) : t('Discount codes for your customers')}
        actions={
          <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            {t('Create coupon')}
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={coupons}
        rowKey={(c) => c.id}
        loading={isLoading}
        error={error}
        onRetry={() => refetch()}
        minWidth={860}
        skeletonRows={4}
        caption={t('Coupons')}
        rowClassName={(c) => (!c.isActive || isExpired(c) ? '[&_td]:text-slate-400' : undefined)}
        empty={
          <TableEmpty
            icon={<TicketPercent className="size-5" />}
            title={t('No coupons yet')}
            description={t('Create a discount code to run a promotion.')}
            action={
              <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
                {t('Create coupon')}
              </Button>
            }
          />
        }
      />

      {editing && <CouponFormModal coupon={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t('Delete coupon?')}
        confirmLabel={t('Delete coupon')}
        loading={deleteCoupon.isPending}
        onConfirm={() => toDelete && deleteCoupon.mutate({ id: toDelete.id, code: toDelete.code }, { onSuccess: () => setToDelete(null) })}
        message={
          <p>
            {tx('{span} will be permanently deleted and can no longer be redeemed. Past orders that used it are not affected.', { span: <span className="font-mono font-semibold text-slate-900">{toDelete?.code}</span> })}
          </p>
        }
      />
    </>
  );
}
