import { cn } from '@/lib/cn';
import { locale, setLocale, t } from '@/lib/i18n';

const LANGUAGES = [
  { code: 'ka', short: 'ქარ', name: 'ქართული' },
  { code: 'en', short: 'ENG', name: 'English' },
] as const;

export function LanguageSwitch({ className }: { className?: string }) {
  return (
    <div role="group" aria-label={t('Language')} className={cn('inline-flex shrink-0 rounded-full bg-slate-100 p-0.5', className)}>
      {LANGUAGES.map(({ code, short, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-label={name}
          aria-pressed={locale === code}
          onClick={() => locale !== code && setLocale(code)}
          className={cn(
            'min-h-8 rounded-full px-2.5 text-xs font-semibold transition-colors',
            locale === code ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900',
          )}
        >
          {short}
        </button>
      ))}
    </div>
  );
}
