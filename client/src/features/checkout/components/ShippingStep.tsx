import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, MapPin, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { addressSchema, emailSchema, type Address, type AddressInput } from '@shop/shared';
import { getErrorMessage } from '@/api/client';
import { Badge, Button, ButtonLink, Checkbox, Input, Skeleton } from '@/components/ui';
import { ADDRESS_FIELD_NAMES, emptyAddress, toAddressInput } from '@/features/account/address';
import { AddressDisplay, AddressFields } from '@/features/account/components';
import { useAddressMutations, useAddresses } from '@/features/account/hooks';
import { FormAlert, applyServerErrors } from '@/features/auth/components';
import { t, tx } from '@/lib/i18n';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import type { CheckoutDraft } from '../draft';
import { OptionCard } from './OptionCard';
import { StepActions, StepCard } from './StepCard';

const shippingSchema = addressSchema.extend({ email: emailSchema, saveAddress: z.boolean() });

const NEW = 'new';

interface ShippingStepProps {
  draft: CheckoutDraft;
  error?: string | null;
  onComplete: (data: { email: string; address: AddressInput; addressId: string | null }) => void;
}

export function ShippingStep({ draft, error, onComplete }: ShippingStepProps) {
  const user = useAuthStore((s) => s.user);
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : '';
  const addressesQuery = useAddresses(!!user);
  const addresses = addressesQuery.data ?? [];
  const { create } = useAddressMutations();
  const [selected, setSelected] = useState<string | null>(null);
  const newAddressRef = useRef<AddressInput | null>(draft.addressId ? null : draft.address);

  const form = useForm({
    resolver: zodResolver(shippingSchema),
    defaultValues: { email: draft.email || user?.email || '', ...(draft.address ?? emptyAddress(fullName)), saveAddress: false },
  });
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    clearErrors,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  const fillAddress = useCallback(
    (values: AddressInput) => {
      for (const key of ADDRESS_FIELD_NAMES) setValue(key, values[key] ?? '', { shouldDirty: true });
      clearErrors([...ADDRESS_FIELD_NAMES]);
    },
    [setValue, clearErrors],
  );

  // Pick the initial address once saved addresses are known.
  useEffect(() => {
    if (selected !== null) return;
    if (!user) return setSelected(NEW);
    if (addressesQuery.isPending) return;
    const list = addressesQuery.data ?? [];
    if (draft.addressId && list.some((a) => a.id === draft.addressId)) return setSelected(draft.addressId);
    if (draft.address) return setSelected(NEW);
    const preferred = list.find((a) => a.isDefault) ?? list[0];
    if (preferred) {
      fillAddress(toAddressInput(preferred));
      setSelected(preferred.id);
    } else {
      setValue('saveAddress', true);
      setSelected(NEW);
    }
  }, [selected, user, addressesQuery.isPending, addressesQuery.data, draft.addressId, draft.address, fillAddress, setValue]);

  const pickSaved = (address: Address) => {
    if (selected === NEW) newAddressRef.current = toAddressInput(getValues());
    fillAddress(toAddressInput(address));
    setSelected(address.id);
  };

  const pickNew = () => {
    if (selected === NEW) return;
    fillAddress(newAddressRef.current ?? emptyAddress(fullName));
    setSelected(NEW);
  };

  const onSubmit = handleSubmit(
    async ({ email, saveAddress, ...rest }) => {
      const address = toAddressInput(rest);
      let addressId = selected && selected !== NEW ? selected : null;
      if (user && selected === NEW && saveAddress) {
        try {
          const saved = await create.mutateAsync({ ...address, label: '', isDefault: addresses.length === 0 });
          addressId = saved.id;
          setSelected(saved.id);
          setValue('saveAddress', false);
          toast.success(t('Address saved to your account'));
        } catch (err) {
          if (applyServerErrors(err, setError, ADDRESS_FIELD_NAMES)) return;
          toast.warning(t('We couldn’t save this address to your account'), { description: getErrorMessage(err) });
        }
      }
      onComplete({ email, address, addressId });
    },
    (formErrors) => {
      // A saved address that no longer passes validation is opened for editing so the errors are visible.
      if (selected !== NEW && ADDRESS_FIELD_NAMES.some((k) => formErrors[k])) setSelected(NEW);
    },
  );

  const showForm = selected === NEW;

  return (
    <StepCard title={t('Shipping details')} description={t('Where should we send your order?')} icon={<MapPin className="size-5" />}>
      <FormProvider {...form}>
        <form onSubmit={onSubmit} noValidate className="space-y-8">
          {error && <FormAlert>{error}</FormAlert>}

          <fieldset className="space-y-4">
            <legend className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">{t('Contact')}</legend>
            {!user && (
              <p className="text-sm text-slate-600">
                {tx('Already have an account? {link}. You can also order without one.', {
                  link: (
                    <Link to="/login" state={{ from: '/checkout' }} className="font-semibold text-brand-600 hover:underline">
                      {t('Sign in')}
                    </Link>
                  ),
                })}
              </p>
            )}
            <Input
              id="checkout-email"
              label={t('Email address')}
              type="email"
              autoComplete="email"
              required
              hint={t('We’ll send your order confirmation and tracking updates here.')}
              error={errors.email?.message}
              {...register('email')}
            />
          </fieldset>

          <fieldset>
            <legend className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">{t('Shipping address')}</legend>
            {selected === null ? (
              <div className="grid gap-3 sm:grid-cols-2" aria-hidden>
                <Skeleton className="h-36 rounded-2xl" />
                <Skeleton className="h-36 rounded-2xl" />
              </div>
            ) : (
              <>
                {addresses.length > 0 && (
                  <div role="radiogroup" aria-label={t('Saved addresses')} className="grid gap-3 sm:grid-cols-2">
                    {addresses.map((address) => (
                      <OptionCard
                        key={address.id}
                        name="shipping-address"
                        value={address.id}
                        checked={selected === address.id}
                        onChange={() => pickSaved(address)}
                      >
                        <span className="mb-1.5 flex flex-wrap items-center gap-2">
                          {address.label && <span className="text-sm font-semibold text-slate-900">{address.label}</span>}
                          {address.isDefault && <Badge tone="brand">{t('Default')}</Badge>}
                        </span>
                        <AddressDisplay address={address} />
                      </OptionCard>
                    ))}
                    <OptionCard name="shipping-address" value={NEW} checked={showForm} onChange={pickNew}>
                      <span className="flex h-full items-center gap-2 text-sm font-semibold text-slate-900">
                        <Plus className="size-4 text-brand-600" aria-hidden /> {t('Use a new address')}
                      </span>
                    </OptionCard>
                  </div>
                )}
                {showForm && (
                  <div className={addresses.length > 0 ? 'mt-6 animate-fade-in rounded-2xl bg-slate-50/70 p-4 sm:p-6' : 'animate-fade-in'}>
                    <AddressFields idPrefix="checkout-address" />
                    {user && (
                      <Checkbox
                        className="mt-5"
                        label={t('Save this address to my account')}
                        description={t('Use it again next time for a faster checkout.')}
                        {...register('saveAddress')}
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </fieldset>

          <StepActions className="mt-0">
            <ButtonLink to="/cart" variant="ghost">
              <ArrowLeft className="size-4" /> {t('Return to cart')}
            </ButtonLink>
            <Button type="submit" size="lg" loading={isSubmitting} disabled={selected === null} rightIcon={<ArrowRight className="size-4" />}>
              {t('Continue to delivery')}
            </Button>
          </StepActions>
        </form>
      </FormProvider>
    </StepCard>
  );
}
