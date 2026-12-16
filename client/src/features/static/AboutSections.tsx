import { ArrowRight, Award, Cookie, FileText, HeartHandshake, Leaf, Lock, RotateCcw, Sparkles, Truck, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { DELIVERY_METHODS, FREE_SHIPPING_THRESHOLD, RETURN_POLICY_DAYS } from '@shop/shared';
import { buttonClasses } from '@/components/ui';
import { useBrands, useCategories } from '@/features/catalog/hooks';
import { Reveal } from '@/features/home/Reveal';
import { cn } from '@/lib/cn';
import { STORE_NAME, SUPPORT_EMAIL } from '@/lib/constants';
import { formatPrice } from '@/lib/format';

export function AboutHero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 to-white">
      <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <div className="animate-fade-up">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">About {STORE_NAME}</p>
          <h1 className="mt-4 text-4xl font-bold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Fewer, better things — <span className="text-brand-600">delivered beautifully.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
            We started {STORE_NAME} with a simple belief: shopping online should feel as considered as walking into your favorite
            neighborhood store. Every product we carry is tested, every brand vetted, and every order handled with care.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className={buttonClasses('primary', 'lg')}>
              Explore the collection <ArrowRight className="size-4" />
            </Link>
            <a href="#story" className={buttonClasses('outline', 'lg')}>
              Our story
            </a>
          </div>
        </div>
        <div className="animate-fade-up [animation-delay:120ms]">
          <img src="/images/banners/about.svg" alt="" className="w-full rounded-3xl shadow-pop ring-1 ring-slate-200/60" />
        </div>
      </div>
    </section>
  );
}

export function Mission() {
  return (
    <section className="container-page py-20" aria-label="Our mission">
      <Reveal className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Our mission</p>
        <p className="mt-5 text-2xl font-semibold leading-snug tracking-tight text-slate-900 sm:text-3xl">
          “To make quality accessible — curating products that last, from brands that care, with service that treats every customer like
          a regular.”
        </p>
      </Reveal>
    </section>
  );
}

export function Stats() {
  const { data: categories } = useCategories();
  const { data: brands } = useBrands();
  const productCount = categories?.reduce((sum, c) => sum + (c.productCount ?? 0), 0);
  const stats = [
    { value: '120K+', label: 'Happy customers' },
    { value: productCount ? `${productCount.toLocaleString()}+` : '500+', label: 'Curated products' },
    { value: brands?.length ? `${brands.length}` : '20+', label: 'Partner brands' },
    { value: '98%', label: 'Customer satisfaction' },
  ];
  return (
    <section aria-label="Lumen Market in numbers" className="container-page">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-slate-200 ring-1 ring-slate-200 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 80} className="bg-white px-6 py-10 text-center">
            <p className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">{s.value}</p>
            <p className="mt-2 text-sm font-medium text-slate-500">{s.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const VALUES = [
  { icon: Award, title: 'Quality first', text: 'Every item is tested by our team before it earns a place in the catalog.' },
  { icon: HeartHandshake, title: 'Customer obsessed', text: 'Real people answer every message — usually within the hour.' },
  { icon: Leaf, title: 'Responsibly made', text: 'We favor brands with transparent supply chains and lower-impact materials.' },
  { icon: Sparkles, title: 'Thoughtful design', text: 'Products that look good, work well and stand the test of time.' },
];

export function Values() {
  return (
    <section aria-label="Our values" className="container-page py-24">
      <Reveal className="mb-12 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">What we stand for</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Values that guide every decision</h2>
      </Reveal>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {VALUES.map(({ icon: Icon, title, text }, i) => (
          <Reveal key={title} delay={i * 80}>
            <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-all hover:-translate-y-1 hover:shadow-card-hover">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon className="size-5.5" />
              </span>
              <h3 className="mt-5 font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const TIMELINE = [
  { year: '2019', title: 'A garage and a spreadsheet', text: 'Two friends start curating 40 products they genuinely loved, shipping every order by hand.' },
  { year: '2020', title: 'Our first 10,000 customers', text: 'Word of mouth does the rest. We move into our first warehouse in Oakland.' },
  { year: '2022', title: 'Going carbon-neutral', text: 'Every shipment is now offset, and 80% of our packaging is recycled or compostable.' },
  { year: '2024', title: 'Five departments, one standard', text: 'We expand into home, sports and beauty — with the same obsessive curation.' },
  { year: 'Today', title: 'Still just getting started', text: 'A team of 60 across three cities, and more than 120,000 customers who keep coming back.' },
];

export function Timeline() {
  return (
    <section id="story" aria-label="Our story" className="scroll-mt-28 bg-slate-50 py-24">
      <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Our story</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">From a garage to your doorstep</h2>
          <p className="mt-4 max-w-md text-slate-600">
            We’ve grown a lot since day one, but the idea hasn’t changed: carry fewer things, and make sure every one of them is worth it.
          </p>
        </Reveal>
        <ol className="relative space-y-10 border-l border-slate-200 pl-8">
          {TIMELINE.map((item, i) => (
            <Reveal as="li" key={item.year} delay={i * 80} className="relative">
              <span className="absolute -left-[41px] top-1 flex size-5 items-center justify-center rounded-full bg-white ring-4 ring-slate-50">
                <span className="size-2.5 rounded-full bg-brand-600" />
              </span>
              <p className="text-sm font-bold text-brand-600">{item.year}</p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-slate-600">{item.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

const TEAM = [
  { name: 'Maya Chen', role: 'Co-founder & CEO', tone: 'from-brand-500 to-violet-500' },
  { name: 'Daniel Okafor', role: 'Co-founder & COO', tone: 'from-emerald-500 to-teal-500' },
  { name: 'Sofia Martínez', role: 'Head of Curation', tone: 'from-rose-500 to-amber-500' },
  { name: 'Liam Novak', role: 'Head of Engineering', tone: 'from-sky-500 to-indigo-500' },
];

export function Team() {
  return (
    <section aria-label="Our team" className="container-page py-24">
      <Reveal className="mb-12 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">The people</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Meet the team</h2>
        <p className="mx-auto mt-3 max-w-xl text-slate-600">A small, senior team that cares a little too much about the details.</p>
      </Reveal>
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        {TEAM.map((m, i) => (
          <Reveal key={m.name} delay={i * 80}>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center transition-shadow hover:shadow-card-hover">
              <span
                className={cn('mx-auto flex size-20 items-center justify-center rounded-full bg-gradient-to-br text-2xl font-bold text-white shadow-card', m.tone)}
                aria-hidden
              >
                {m.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')}
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{m.name}</h3>
              <p className="text-sm text-slate-500">{m.role}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

interface PolicyProps {
  id: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

function Policy({ id, icon, title, children }: PolicyProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <h3 id={`${id}-title`} className="flex items-center gap-3 text-lg font-semibold text-slate-900">
        <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">{icon}</span>
        {title}
      </h3>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}

export function Policies() {
  const nav = [
    ['shipping', 'Shipping'],
    ['returns', 'Returns'],
    ['careers', 'Careers'],
    ['sustainability', 'Sustainability'],
    ['privacy', 'Privacy'],
    ['terms', 'Terms'],
    ['cookies', 'Cookies'],
  ];
  return (
    <section aria-label="Policies and information" className="bg-slate-50 py-24">
      <div className="container-page grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Good to know</p>
          <ul className="scrollbar-none flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
            {nav.map(([id, label]) => (
              <li key={id} className="shrink-0">
                <a href={`#${id}`} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-6">
          <Policy id="shipping" icon={<Truck className="size-5" />} title="Shipping">
            <p>
              We ship to all 50 states. Standard delivery is free on orders over {formatPrice(FREE_SHIPPING_THRESHOLD)}; orders placed before
              2pm PT on business days leave our warehouse the same day.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              {DELIVERY_METHODS.map((m) => (
                <li key={m.id}>
                  <strong className="font-semibold text-slate-800">{m.label}</strong> — {m.description}, {formatPrice(m.price)}
                </li>
              ))}
            </ul>
          </Policy>
          <Policy id="returns" icon={<RotateCcw className="size-5" />} title="Returns & refunds">
            <p>
              Not quite right? Return unused items in their original packaging within {RETURN_POLICY_DAYS} days of delivery — return shipping
              is on us. Refunds are issued to your original payment method within 5–7 business days of receiving your return.
            </p>
            <p>Exchanges for a different size or color are always free. Final-sale items are clearly marked on the product page.</p>
          </Policy>
          <Policy id="careers" icon={<Users className="size-5" />} title="Careers">
            <p>
              We’re a small team with big ambitions, hiring across curation, customer care, operations and engineering. Remote-friendly,
              generous product allowance and a culture of craft.
            </p>
            <p>
              Interested? Send your portfolio or CV to{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-brand-600 hover:underline">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </Policy>
          <Policy id="sustainability" icon={<Leaf className="size-5" />} title="Sustainability">
            <p>
              Every shipment is carbon-offset, 80% of our packaging is recycled or compostable, and we prioritize brands that publish
              their supply-chain practices. We report our progress every year.
            </p>
          </Policy>
          <Policy id="privacy" icon={<Lock className="size-5" />} title="Privacy policy">
            <p>
              We collect only what we need to process your orders and improve your experience. We never sell your personal data. Payment
              details are encrypted and we only ever store the last four digits of your card.
            </p>
            <p>You can request a copy or deletion of your data at any time by contacting our support team.</p>
          </Policy>
          <Policy id="terms" icon={<FileText className="size-5" />} title="Terms of service">
            <p>
              By using {STORE_NAME} you agree to our terms of sale: prices are shown in USD and include applicable discounts; taxes are
              calculated at checkout. We reserve the right to cancel orders affected by pricing errors, with a full refund.
            </p>
          </Policy>
          <Policy id="cookies" icon={<Cookie className="size-5" />} title="Cookie policy">
            <p>
              We use essential cookies to keep you signed in and remember your cart, plus privacy-friendly analytics to understand what’s
              working. We don’t use third-party advertising cookies.
            </p>
          </Policy>
        </div>
      </div>
    </section>
  );
}

export function AboutCta() {
  return (
    <section aria-label="Start shopping" className="container-page py-24">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 px-8 py-14 text-center sm:px-16">
          <div className="absolute -left-20 -top-20 size-72 rounded-full bg-brand-600/30 blur-3xl" aria-hidden />
          <div className="absolute -bottom-24 -right-16 size-72 rounded-full bg-violet-500/25 blur-3xl" aria-hidden />
          <h2 className="relative text-3xl font-bold tracking-tight text-white sm:text-4xl">Ready to find something you’ll love?</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-slate-300">Browse our curated collection — free shipping over {formatPrice(FREE_SHIPPING_THRESHOLD)}.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/shop" className={buttonClasses('primary', 'lg', 'bg-white text-slate-900 hover:bg-brand-50')}>
              Start shopping <ArrowRight className="size-4" />
            </Link>
            <Link to="/contact" className={buttonClasses('ghost', 'lg', 'text-white ring-1 ring-white/25 hover:bg-white/10 hover:text-white')}>
              Contact us
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
