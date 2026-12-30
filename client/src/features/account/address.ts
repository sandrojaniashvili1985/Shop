import type { AddressInput } from '@shop/shared';
import { t } from '@/lib/i18n';

export const ADDRESS_FIELD_NAMES = ['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'postalCode', 'country'] as const;

export const emptyAddress = (fullName = ''): AddressInput => ({
  fullName,
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: t('Georgia'),
});

/** Picks the plain address fields from a saved address (dropping id/label/isDefault, nulls → ''). */
export function toAddressInput(address: Partial<Record<(typeof ADDRESS_FIELD_NAMES)[number], string | null>>): AddressInput {
  return {
    fullName: address.fullName ?? '',
    phone: address.phone ?? '',
    line1: address.line1 ?? '',
    line2: address.line2 ?? '',
    city: address.city ?? '',
    state: address.state ?? '',
    postalCode: address.postalCode ?? '',
    country: address.country ?? '',
  };
}
