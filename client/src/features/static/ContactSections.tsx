import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD, MAX_CART_QUANTITY, RETURN_POLICY_DAYS } from '@shop/shared';
import { Accordion } from '@/components/ui';
import { Reveal } from '@/features/home/Reveal';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/constants';
import { formatPrice } from '@/lib/format';
import { STORE_ADDRESS, SUPPORT_HOURS } from './contactDetails';

export function ContactInfoCards() {
  const cards = [
    {
      icon: Mail,
      title: 'Email us',
      lines: [SUPPORT_EMAIL],
      href: `mailto:${SUPPORT_EMAIL}`,
      note: 'Replies within 1 business day',
    },
    {
      icon: Phone,
      title: 'Call us',
      lines: [SUPPORT_PHONE],
      href: `tel:${SUPPORT_PHONE.replace(/[^\d+]/g, '')}`,
      note: 'Toll-free in the US',
    },
    {
      icon: MapPin,
      title: 'Visit us',
      lines: [STORE_ADDRESS.line1, STORE_ADDRESS.line2],
      note: STORE_ADDRESS.country,
    },
    {
      icon: Clock,
      title: 'Support hours',
      lines: SUPPORT_HOURS.map((h) => `${h.days}: ${h.hours}`),
      note: 'Closed on public holidays',
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cards.map(({ icon: Icon, title, lines, href, note }, i) => (
        <Reveal key={title} delay={i * 60}>
          <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-card">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Icon className="size-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
            <div className="mt-1 space-y-0.5 text-sm text-slate-700">
              {lines.map((line) =>
                href ? (
                  <a key={line} href={href} className="block font-medium text-brand-700 hover:underline">
                    {line}
                  </a>
                ) : (
                  <p key={line}>{line}</p>
                ),
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">{note}</p>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

/** Decorative, map-like panel (no third-party embeds). */
export function MapPanel() {
  return (
    <div className="relative h-64 overflow-hidden rounded-3xl bg-slate-100 ring-1 ring-slate-200" aria-hidden>
      <svg className="absolute inset-0 size-full" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" viewBox="0 0 600 260">
        <defs>
          <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="#e2e8f0" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="600" height="260" fill="#f8fafc" />
        <rect width="600" height="260" fill="url(#map-grid)" />
        <path d="M0 190 C120 150 180 210 300 170 S480 120 600 150 V260 H0Z" fill="#dbeafe" />
        <path d="M-10 60 L620 140" stroke="#ffffff" strokeWidth="14" />
        <path d="M180 -10 L260 270" stroke="#ffffff" strokeWidth="12" />
        <path d="M420 -10 L380 270" stroke="#ffffff" strokeWidth="10" />
        <path d="M-10 60 L620 140" stroke="#e2e8f0" strokeWidth="2" strokeDasharray="10 10" />
        <rect x="60" y="80" width="90" height="50" rx="8" fill="#dcfce7" />
        <rect x="450" y="40" width="110" height="60" rx="8" fill="#dcfce7" />
      </svg>
      <div className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-full">
        <span className="absolute left-1/2 top-full size-10 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-brand-500/30" />
        <span className="relative flex size-12 items-center justify-center rounded-full rounded-br-none bg-brand-600 text-white shadow-pop rotate-45">
          <MapPin className="size-5 -rotate-45" />
        </span>
      </div>
      <div className="absolute bottom-4 left-4 rounded-2xl bg-white/95 px-4 py-3 text-sm shadow-card ring-1 ring-slate-200 backdrop-blur">
        <p className="font-semibold text-slate-900">Lumen Market HQ</p>
        <p className="text-xs text-slate-500">
          {STORE_ADDRESS.line1}, {STORE_ADDRESS.line2}
        </p>
      </div>
    </div>
  );
}

const FAQ = [
  {
    q: 'How long does shipping take?',
    a: `Standard delivery takes 3–5 business days, Express 1–2 business days, and Next-Day arrives the following business day when you order before 2pm. Standard shipping is free on orders over ${formatPrice(FREE_SHIPPING_THRESHOLD)}.`,
  },
  {
    q: 'What is your return policy?',
    a: `You can return unused items in their original packaging within ${RETURN_POLICY_DAYS} days of delivery — return shipping is free. Refunds are processed to your original payment method within 5–7 business days.`,
  },
  {
    q: 'Which payment methods do you accept?',
    a: 'We accept Visa, Mastercard, American Express and Discover. All payments are processed over a secure, encrypted connection and we never store your full card number.',
  },
  {
    q: 'How can I track my order?',
    a: 'Once your order ships you’ll receive an email with tracking details. You can also follow every step from Account → Orders, including the estimated delivery date.',
  },
  {
    q: 'Do your products come with a warranty?',
    a: 'All electronics include the manufacturer’s warranty (typically 1–2 years). If anything arrives damaged or defective, contact us within 30 days and we’ll replace it free of charge.',
  },
  {
    q: 'Do I need an account to place an order?',
    a: `You can browse, build a cart and save a wishlist as a guest; sign in at checkout and everything carries over. An account lets you track orders, save addresses and leave reviews. You can order up to ${MAX_CART_QUANTITY} units of each item.`,
  },
];

export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-28">
      <Reveal className="mb-8 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">FAQ</p>
        <h2 id="faq-title" className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          Frequently asked questions
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-slate-500">Quick answers to the questions we hear most often.</p>
      </Reveal>
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white px-6 sm:px-8">
        {FAQ.map((item, i) => (
          <Accordion key={item.q} title={item.q} defaultOpen={i === 0} className="last:border-b-0">
            <p className="pr-8 text-sm leading-relaxed text-slate-600">{item.a}</p>
          </Accordion>
        ))}
      </div>
    </section>
  );
}
