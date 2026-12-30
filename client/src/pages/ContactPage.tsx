import { ContactForm } from '@/features/static/ContactForm';
import { ContactInfoCards, FaqSection, MapPanel } from '@/features/static/ContactSections';
import { useScrollToHash } from '@/features/static/useScrollToHash';
import { Breadcrumbs } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { t } from '@/lib/i18n';

export default function ContactPage() {
  useDocumentTitle(t('Contact us'));
  useScrollToHash();
  return (
    <div>
      <section className="bg-gradient-to-b from-brand-50/70 to-white">
        <div className="container-page py-10 sm:py-14">
          <Breadcrumbs items={[{ label: t('Home'), to: '/' }, { label: t('Contact') }]} />
          <div className="mt-6 max-w-2xl animate-fade-up">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">{t('We’re here to help')}</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">{t('Get in touch')}</h1>
            <p className="mt-4 text-lg text-slate-600">
              {t('Questions about an order, a product or a partnership? Send us a note — a real person will reply, usually within the hour during support hours.')}
            </p>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-10 pb-20 pt-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
        <ContactForm />
        <div className="space-y-6">
          <ContactInfoCards />
          <MapPanel />
        </div>
      </div>

      <div className="bg-slate-50 py-20">
        <div className="container-page">
          <FaqSection />
        </div>
      </div>
    </div>
  );
}
