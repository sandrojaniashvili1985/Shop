import { Gift } from 'lucide-react';
import { NewsletterForm } from '@/components/NewsletterForm';
import { t } from '@/lib/i18n';
import { Reveal } from './Reveal';

export function NewsletterSection() {
  return (
    <Reveal>
      <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-brand-50 via-white to-violet-50 ring-1 ring-brand-100">
        <div className="grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-2 lg:p-14">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-200">
              <Gift className="size-3.5" /> {t('10% off your first order')}
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t('Stay in the loop')}</h2>
            <p className="mt-3 max-w-md text-slate-600">
              {t('Be first to hear about new drops, members-only deals and seasonal edits. One thoughtful email a week — unsubscribe anytime.')}
            </p>
            <NewsletterForm className="mt-7 max-w-md" />
            <p className="mt-3 text-xs text-slate-500">{t('By subscribing you agree to our privacy policy.')}</p>
          </div>
          <img src="/images/banners/newsletter.svg" alt="" loading="lazy" className="mx-auto w-full max-w-md max-lg:hidden" />
        </div>
      </div>
    </Reveal>
  );
}
