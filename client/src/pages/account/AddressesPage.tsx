import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Address } from '@shop/shared';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AccountPageHeader, AddressDisplay, AddressFormModal } from '@/features/account/components';
import { useAddressMutations, useAddresses } from '@/features/account/hooks';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/cn';
import { t, tx } from '@/lib/i18n';

export default function AddressesPage() {
  useDocumentTitle(t('Addresses'));
  const { data: addresses, isPending, isError, refetch } = useAddresses();
  const { remove, setDefault } = useAddressMutations();
  const [editing, setEditing] = useState<Address | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Address | null>(null);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (address: Address) => {
    setEditing(address);
    setFormOpen(true);
  };

  return (
    <div>
      <AccountPageHeader
        title={t('Addresses')}
        description={t('Manage where your orders are delivered.')}
        action={
          addresses &&
          addresses.length > 0 && (
            <Button leftIcon={<Plus className="size-4" />} onClick={openNew}>
              {t('Add address')}
            </Button>
          )
        }
      />

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2" aria-hidden>
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState title={t('We couldn’t load your addresses')} onRetry={() => void refetch()} />
      ) : addresses.length === 0 ? (
        <EmptyState
          className="rounded-2xl border border-dashed border-slate-200"
          icon={<MapPin className="size-7" />}
          title={t('No saved addresses')}
          description={t('Save your shipping addresses for a faster checkout.')}
          action={
            <Button leftIcon={<Plus className="size-4" />} onClick={openNew}>
              {t('Add your first address')}
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <li
              key={address.id}
              className={cn(
                'flex flex-col rounded-2xl border bg-white p-5 transition-shadow hover:shadow-card',
                address.isDefault ? 'border-brand-300 ring-1 ring-brand-200' : 'border-slate-200',
              )}
            >
              <div className="mb-3 flex min-h-6 flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">{address.label || t('Address')}</span>
                {address.isDefault && <Badge tone="brand">{t('Default')}</Badge>}
              </div>
              <AddressDisplay address={address} className="flex-1" />
              <div className="mt-5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-4">
                <Button variant="ghost" size="sm" leftIcon={<Pencil className="size-3.5" />} onClick={() => openEdit(address)}>
                  {t('Edit')}
                </Button>
                {!address.isDefault && (
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Star className="size-3.5" />}
                    loading={setDefault.isPending && setDefault.variables === address.id}
                    onClick={() => setDefault.mutate(address.id)}
                  >
                    {t('Set as default')}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  leftIcon={<Trash2 className="size-3.5" />}
                  onClick={() => setDeleting(address)}
                  aria-label={t('Delete {address} for {fullName}', { address: address.label || 'address', fullName: address.fullName })}
                >
                  {t('Delete')}
                </Button>
              </div>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={openNew}
              className="flex h-full min-h-52 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 p-5 text-sm font-semibold text-slate-500 transition-colors hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700"
            >
              {tx('{span}Add a new address', { span: <span className="flex size-10 items-center justify-center rounded-full bg-slate-100">
                <Plus className="size-5" aria-hidden />
              </span> })}
            </button>
          </li>
        </ul>
      )}

      <AddressFormModal open={formOpen} onClose={() => setFormOpen(false)} address={editing} isFirst={!addresses?.length} />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
        loading={remove.isPending}
        title={t('Delete this address?')}
        message={
          deleting && (
            <>
              <p className="mb-3">{t('This address will be removed from your account.')}</p>
              <AddressDisplay address={deleting} showPhone={false} className="rounded-xl bg-slate-50 p-3" />
              {deleting.isDefault && <p className="mt-3 text-xs text-slate-500">{t('Another saved address will become your default.')}</p>}
            </>
          )
        }
        confirmLabel={t('Delete address')}
      />
    </div>
  );
}
