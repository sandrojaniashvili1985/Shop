import { STORE } from '@shop/shared';
import { t } from '@/lib/i18n';

export const STORE_NAME = STORE.name;
export const SUPPORT_EMAIL = STORE.supportEmail;
export const SUPPORT_PHONE = STORE.supportPhone;

export const MAIN_NAV = [
  { label: t('Home'), to: '/' },
  { label: t('Shop'), to: '/shop' },
  { label: t('Deals'), to: '/deals' },
  { label: t('New Arrivals'), to: '/new-arrivals' },
  { label: t('About Us'), to: '/about' },
  { label: t('Contact'), to: '/contact' },
] as const;

export const STORAGE_KEYS = {
  cart: 'lm-cart',
  wishlist: 'lm-wishlist',
  recentlyViewed: 'lm-recently-viewed',
  checkout: 'lm-checkout',
  pendingOrder: 'lm-pending-order',
  listingMode: 'lm-listing-mode',
} as const;
