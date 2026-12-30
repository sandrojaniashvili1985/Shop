import { STORE } from '@shop/shared';
import { t } from '@/lib/i18n';

export const STORE_ADDRESS = STORE.address;

export const SUPPORT_HOURS = [
  { days: t('Mon – Fri'), hours: t('8:00 – 20:00 PT') },
  { days: t('Sat – Sun'), hours: t('9:00 – 17:00 PT') },
];
