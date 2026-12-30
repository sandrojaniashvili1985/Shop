import { AsyncLocalStorage } from 'node:async_hooks';
import type { RequestHandler } from 'express';
import { DEFAULT_LOCALE, type Locale } from '@shop/shared';

/** The visitor's language, available anywhere while a request is being handled. */
const store = new AsyncLocalStorage<Locale | null>();

export const currentLocale = (): Locale => store.getStore() ?? DEFAULT_LOCALE;

/** Reads the language the website sends in `Accept-Language` (`ka` or `en`). */
export const localeMiddleware: RequestHandler = (req, res, next) => {
  res.vary('Accept-Language');
  const header = req.headers['accept-language']?.trim().toLowerCase() ?? '';
  store.run(header.startsWith('en') ? 'en' : DEFAULT_LOCALE, next);
};

/** The admin panel edits the main texts, so it must never receive translated ones. */
export const untranslatedMiddleware: RequestHandler = (_req, _res, next) => store.run(null, next);

/** Picks the Georgian text for Georgian visitors when there is one. */
export function localized<T extends string | null>(main: T, ka: string | null | undefined): T | string {
  return store.getStore() === 'ka' && ka ? ka : main;
}
