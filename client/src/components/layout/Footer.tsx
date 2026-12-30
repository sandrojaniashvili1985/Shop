import { CreditCard, Headphones, Mail, MapPin, Phone, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router';
import { FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS, STORE } from '@shop/shared';
import { NewsletterForm } from '@/components/NewsletterForm';
import { useCategories } from '@/features/catalog/hooks';
import { STORE_NAME, SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/constants';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { Logo } from './Logo';

const perks = [
  { icon: Truck, title: t('Free shipping'), text: t('On orders over {freeShippingThreshold}', { freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD) }) },
  { icon: RotateCcw, title: t('{returnPolicyDays}-day returns', { returnPolicyDays: RETURN_POLICY_DAYS }), text: t('Hassle-free and free of charge') },
  { icon: ShieldCheck, title: t('Secure checkout'), text: t('256-bit SSL encryption') },
  { icon: Headphones, title: t('24/7 support'), text: t('Real humans, fast answers') },
];

export function ServicePerks() {
  return (
    <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
      {perks.map(({ icon: Icon, title, text }) => (
        <div key={title} className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Icon className="size-5.5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="text-xs text-slate-500 sm:text-sm">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Footer() {
  const { data: categories } = useCategories();
  const col = 'space-y-3 text-sm';
  const link = 'text-slate-400 transition-colors hover:text-white';
  return (
    <footer className="mt-24 bg-slate-950 text-slate-300">
      <div className="border-b border-white/10">
        <div className="container-page grid gap-8 py-12 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white">{t('Join the {shortName} insider list', { shortName: STORE.shortName })}</h2>
            <p className="mt-2 text-slate-400">{t('Early access to drops, members-only deals and 10% off your first order.')}</p>
          </div>
          <NewsletterForm dark className="lg:ml-auto lg:w-full lg:max-w-md" />
        </div>
      </div>

      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo inverted />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            {t('Thoughtfully curated electronics, fashion, home, sports and beauty essentials — delivered fast, with returns that are always free.')}
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-slate-400">
            <li className="flex items-center gap-2.5">
              <MapPin className="size-4 text-slate-500" /> {`${STORE.address.line1}, ${STORE.address.line2}`}
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="size-4 text-slate-500" /> {SUPPORT_PHONE}
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="size-4 text-slate-500" /> {SUPPORT_EMAIL}
            </li>
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-white">{t('Shop')}</h3>
          <ul className={col}>
            {categories?.map((c) => (
              <li key={c.id}>
                <Link to={`/category/${c.slug}`} className={link}>
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/deals" className={link}>
                {t('Deals')}
              </Link>
            </li>
            <li>
              <Link to="/new-arrivals" className={link}>
                {t('New Arrivals')}
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-white">{t('Customer care')}</h3>
          <ul className={col}>
            <li><Link to="/contact" className={link}>{t('Contact us')}</Link></li>
            <li><Link to="/account/orders" className={link}>{t('Track your order')}</Link></li>
            <li><Link to="/about#shipping" className={link}>{t('Shipping & delivery')}</Link></li>
            <li><Link to="/about#returns" className={link}>{t('Returns & exchanges')}</Link></li>
            <li><Link to="/contact#faq" className={link}>{t('FAQ')}</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-white">{t('Company')}</h3>
          <ul className={col}>
            <li><Link to="/about" className={link}>{t('About us')}</Link></li>
            <li><Link to="/about#careers" className={link}>{t('Careers')}</Link></li>
            <li><Link to="/about#sustainability" className={link}>{t('Sustainability')}</Link></li>
            <li><Link to="/account" className={link}>{t('My account')}</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-white">{t('We accept')}</h3>
          <div className="flex flex-wrap gap-2">
            {['VISA', 'MC', 'AMEX'].map((p) => (
              <span key={p} className="flex h-8 items-center rounded-md bg-white/10 px-2.5 text-[10px] font-bold tracking-wider text-slate-200">
                {p}
              </span>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <CreditCard className="size-4" /> {t('Payments are encrypted & secure')}
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-6 text-xs text-slate-500 sm:flex-row">
          <p>{t('© {year} {storeName}. All rights reserved.', { year: new Date().getFullYear(), storeName: STORE_NAME })}</p>
          <div className="flex gap-5">
            <Link to="/about#privacy" className="hover:text-white">{t('Privacy')}</Link>
            <Link to="/about#terms" className="hover:text-white">{t('Terms')}</Link>
            <Link to="/about#cookies" className="hover:text-white">{t('Cookies')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
