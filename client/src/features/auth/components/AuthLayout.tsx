import { Gift, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import { FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS } from '@shop/shared';
import { STORE_NAME } from '@/lib/constants';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

const benefits = [
  { icon: Truck, text: t('Free shipping on orders over {freeShippingThreshold}', { freeShippingThreshold: formatPrice(FREE_SHIPPING_THRESHOLD) }) },
  { icon: RotateCcw, text: t('{returnPolicyDays}-day hassle-free returns', { returnPolicyDays: RETURN_POLICY_DAYS }) },
  { icon: Gift, text: t('Members-only drops & early access to sales') },
  { icon: ShieldCheck, text: t('Secure checkout & saved addresses') },
];

interface AuthLayoutProps {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  artTitle?: string;
  artText?: string;
}

export function AuthLayout({
  title,
  subtitle,
  icon,
  children,
  footer,
  artTitle = t('Everything you love, in one place.'),
  artText = t('Join thousands of shoppers who trust {storeName} for curated essentials, fast delivery and service that actually cares.', { storeName: STORE_NAME }),
}: AuthLayoutProps) {
  return (
    <div className="container-page py-8 sm:py-12 lg:py-14">
      <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card lg:min-h-[680px] lg:grid-cols-2">
        <section className="flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16" aria-labelledby="auth-title">
          <div className="mx-auto w-full max-w-md animate-fade-up">
            {icon && (
              <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                {icon}
              </div>
            )}
            <h1 id="auth-title" className="text-3xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            {subtitle && <p className="mt-2 text-slate-500">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 border-t border-slate-100 pt-6 text-center text-sm text-slate-600">{footer}</div>}
          </div>
        </section>

        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-violet-700 lg:block" aria-hidden>
          <img src="/images/banners/auth.svg" alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
          <div className="relative flex h-full flex-col justify-end p-12 text-white xl:p-14">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-200">{STORE_NAME}</p>
            <h2 className="mt-3 max-w-md text-3xl font-bold leading-tight tracking-tight xl:text-4xl">{artTitle}</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">{artText}</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {benefits.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 text-sm backdrop-blur-sm ring-1 ring-white/15">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <Icon className="size-4.5" />
                  </span>
                  <span className="leading-snug text-white/90">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
