import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { savedAddressSchema, type Address } from '@shop/shared';
import { getErrorMessage } from '@/api/client';
import { Button, Checkbox, Input, Modal } from '@/components/ui';
import { FormAlert, applyServerErrors } from '@/features/auth/components';
import { t } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { useAddressMutations } from '../hooks';
import { ADDRESS_FIELD_NAMES, emptyAddress, toAddressInput } from '../address';
import { AddressFields } from './AddressFields';

interface AddressFormModalProps {
  open: boolean;
  onClose: () => void;
  address?: Address | null;
  /** True when the user has no saved addresses yet (the first one always becomes default). */
  isFirst?: boolean;
}

export function AddressFormModal({ open, onClose, address, isFirst }: AddressFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={address ? t('Edit address') : t('Add a new address')}
      description={address ? t('Update the details of this saved address.') : t('Save an address for faster checkout.')}
    >
      {/* Keyed so the form re-initialises with the right defaults each time it opens. */}
      <AddressForm key={address?.id ?? 'new'} address={address} isFirst={isFirst} onDone={onClose} />
    </Modal>
  );
}

function AddressForm({ address, isFirst, onDone }: { address?: Address | null; isFirst?: boolean; onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const { create, update } = useAddressMutations();
  const mutation = address ? update : create;
  const form = useForm({
    resolver: zodResolver(savedAddressSchema),
    defaultValues: {
      ...(address ? toAddressInput(address) : emptyAddress(user ? `${user.firstName} ${user.lastName}` : '')),
      label: address?.label ?? '',
      isDefault: address?.isDefault ?? !!isFirst,
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = form;

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (address) await update.mutateAsync({ id: address.id, body: values });
      else await create.mutateAsync(values);
      toast.success(address ? t('Address updated') : t('Address saved'));
      onDone();
    } catch (error) {
      applyServerErrors(error, setError, [...ADDRESS_FIELD_NAMES, 'label', 'isDefault']);
    }
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {mutation.isError && <FormAlert>{getErrorMessage(mutation.error)}</FormAlert>}
        <Input
          id="saved-address-label"
          label={t('Label (optional)')}
          placeholder={t('e.g. Home, Work')}
          maxLength={30}
          error={errors.label?.message}
          {...register('label')}
        />
        <AddressFields idPrefix="saved-address" />
        <Checkbox
          label={t('Set as default address')}
          description={isFirst ? t('Your first address is automatically your default.') : t('Used automatically at checkout.')}
          disabled={isFirst || address?.isDefault}
          {...register('isDefault')}
        />
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onDone}>
            {t('Cancel')}
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {address ? t('Save changes') : t('Save address')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
