/**
 * Store identity: the ONE place to change the shop's name and contact details.
 * Used by the website, the admin panel and every email the shop sends.
 */
export const STORE = {
  name: 'Lumen Market',
  /** Short name used in the admin panel and in sentences such as "New to Lumen?". */
  shortName: 'Lumen',
  supportEmail: 'support@lumenmarket.com',
  supportPhone: '+995 597 127 697',
  address: { line1: '500 Market Street', line2: 'San Francisco, CA 94105', country: 'United States' },
} as const;
