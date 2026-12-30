import { useFormContext } from 'react-hook-form';
import type { AddressInput } from '@shop/shared';
import { Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/i18n';

/**
 * Address inputs bound to the surrounding `<FormProvider>`. The parent form must have the
 * address fields (fullName, phone, line1, …) at its root, validated by `addressSchema` or an extension of it.
 */
export function AddressFields({ className, idPrefix = 'address' }: { className?: string; idPrefix?: string }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<AddressInput>();
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', className)}>
      <Input id={id('fullName')} label={t('Full name')} autoComplete="name" required error={errors.fullName?.message} {...register('fullName')} />
      <Input
        id={id('phone')}
        label={t('Phone')}
        type="tel"
        autoComplete="tel"
        placeholder="+995 5XX XX XX XX"
        required
        error={errors.phone?.message}
        {...register('phone')}
      />
      <Input
        id={id('line1')}
        label={t('Address')}
        autoComplete="address-line1"
        placeholder={t('Street address')}
        required
        wrapperClassName="sm:col-span-2"
        error={errors.line1?.message}
        {...register('line1')}
      />
      <Input
        id={id('line2')}
        label={t('Apartment, suite, etc. (optional)')}
        autoComplete="address-line2"
        wrapperClassName="sm:col-span-2"
        error={errors.line2?.message}
        {...register('line2')}
      />
      <Input id={id('city')} label={t('City')} autoComplete="address-level2" required error={errors.city?.message} {...register('city')} />
      <Input
        id={id('state')}
        label={t('Region (optional)')}
        autoComplete="address-level1"
        error={errors.state?.message}
        {...register('state')}
      />
      <Input
        id={id('postalCode')}
        label={t('Postal code (optional)')}
        autoComplete="postal-code"
        error={errors.postalCode?.message}
        {...register('postalCode')}
      />
      <Input id={id('country')} label={t('Country')} autoComplete="country-name" required error={errors.country?.message} {...register('country')} />
    </div>
  );
}
