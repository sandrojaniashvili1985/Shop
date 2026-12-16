export const STORE_NAME = 'Lumen Market';
export const SUPPORT_EMAIL = 'support@lumenmarket.com';
export const SUPPORT_PHONE = '+1 (800) 555-0199';

export const MAIN_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/shop' },
  { label: 'Deals', to: '/deals' },
  { label: 'New Arrivals', to: '/new-arrivals' },
  { label: 'About Us', to: '/about' },
  { label: 'Contact', to: '/contact' },
] as const;

export const STORAGE_KEYS = {
  cart: 'lm-cart',
  wishlist: 'lm-wishlist',
  recentlyViewed: 'lm-recently-viewed',
  checkout: 'lm-checkout',
  listingMode: 'lm-listing-mode',
} as const;
