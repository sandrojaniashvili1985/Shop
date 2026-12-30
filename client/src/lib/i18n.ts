import { Fragment, createElement, type ReactNode } from 'react';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@shop/shared';
import { ka, kaPatterns } from '@/locales/ka';

const STORAGE_KEY = 'lm-locale';

function storedLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if ((LOCALES as readonly string[]).includes(saved ?? '')) return saved as Locale;
  } catch {
    // Storage can be blocked; use the default language.
  }
  return DEFAULT_LOCALE;
}

/** Fixed for the lifetime of the page: changing the language reloads it. */
export const locale: Locale = storedLocale();

export function setLocale(next: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    return;
  }
  window.location.reload();
}

type Vars = Record<string, string | number>;

/** Looks up the English text in the Georgian dictionary. Untranslated text is shown in English. */
export const lookup = (text: string) => (locale === 'ka' ? (ka[text] ?? text) : text);

/** Translates interface text. The English text itself is the key: `t('Order {number}', { number })`. */
export function t(text: string, vars?: Vars) {
  const translated = lookup(text);
  return vars ? translated.replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match)) : translated;
}

/** Like `t`, for sentences that contain links or bold text. */
export function tx(text: string, vars: Record<string, ReactNode>): ReactNode {
  return lookup(text)
    .split(/(\{\w+\})/)
    .map((part, i) => createElement(Fragment, { key: i }, /^\{\w+\}$/.test(part) ? vars[part.slice(1, -1)] : part));
}

/** Translates messages that arrive in English from the server or from form validation, including ones that contain names and numbers. */
export function translateMessage(message: string): string {
  if (locale !== 'ka' || ka[message]) return lookup(message);
  for (const [pattern, replacement] of kaPatterns) {
    if (pattern.test(message)) return message.replace(pattern, replacement);
  }
  return message;
}
