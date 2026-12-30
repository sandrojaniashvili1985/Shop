import { DELIVERY_METHODS, STORE, type ContactInput, type Locale, type OrderStatus } from '@shop/shared';
import { env } from '../../config/env';
import { sendEmail } from '../../lib/email';
import { toMoney, type OrderRecord } from '../../lib/mappers';
import { orderAccessToken } from '../../lib/orderAccess';

const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (v: OrderRecord['total']) => `${toMoney(v).toFixed(2)} ₾`;
const asLocale = (v: string): Locale => (v === 'en' ? 'en' : 'ka');

interface Content {
  subject: string;
  heading: string;
  /** Plain-text paragraphs. */
  paragraphs: string[];
  rows?: [string, string][];
  button?: { label: string; url: string };
}

function compose({ subject, heading, paragraphs, rows = [], button }: Content) {
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px">
<tr><td style="padding:32px">
<p style="margin:0 0 24px;font-weight:bold;color:#4f46e5">${escape(STORE.name)}</p>
<h1 style="margin:0 0 16px;font-size:22px">${escape(heading)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.6;white-space:pre-line">${escape(p)}</p>`).join('\n')}
${
  rows.length
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border-top:1px solid #e2e8f0">${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:10px 12px 10px 0;border-bottom:1px solid #e2e8f0;color:#475569">${escape(k)}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #e2e8f0;white-space:nowrap">${escape(v)}</td></tr>`,
        )
        .join('')}</table>`
    : ''
}
${button ? `<p style="margin:0"><a href="${escape(button.url)}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">${escape(button.label)}</a></p>` : ''}
</td></tr></table>
<p style="font-size:12px;color:#64748b">${escape(STORE.supportEmail)} · ${escape(STORE.supportPhone)}</p>
</td></tr></table></body></html>`;
  const text = [
    heading,
    ...paragraphs,
    ...(rows.length ? [rows.map(([k, v]) => `${k}: ${v}`).join('\n')] : []),
    ...(button ? [`${button.label}: ${button.url}`] : []),
    `${STORE.name} · ${STORE.supportEmail} · ${STORE.supportPhone}`,
  ].join('\n\n');
  return { subject: subject.replace(/\s+/g, ' '), html, text };
}

const orderUrl = (o: OrderRecord) => `${env.CLIENT_ORIGIN}/order/success/${o.id}?token=${orderAccessToken(o.id)}`;

const DELIVERY_KA: Record<string, string> = { standard: 'სტანდარტული მიწოდება', express: 'ექსპრეს მიწოდება', nextday: 'მიწოდება მეორე დღეს' };
const PAYMENT_LABEL: Record<OrderRecord['paymentMethod'], Record<Locale, string>> = {
  CARD: { ka: 'ბარათით გადახდა', en: 'Card payment' },
  INSTALLMENT: { ka: 'განვადება', en: 'Instalments' },
  COD: { ka: 'გადახდა მიწოდებისას', en: 'Cash on delivery' },
};

function orderRows(o: OrderRecord, locale: Locale): [string, string][] {
  const L = (ka: string, en: string) => (locale === 'ka' ? ka : en);
  const delivery = DELIVERY_METHODS.find((m) => m.id === o.deliveryMethod)?.label ?? o.deliveryMethod;
  return [
    ...o.items.map((i): [string, string] => [
      `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} × ${i.quantity}`,
      `${(toMoney(i.unitPrice) * i.quantity).toFixed(2)} ₾`,
    ]),
    ...(toMoney(o.discount) > 0 ? [[L('ფასდაკლება', 'Discount'), `−${money(o.discount)}`] as [string, string]] : []),
    [locale === 'ka' ? (DELIVERY_KA[o.deliveryMethod] ?? delivery) : delivery, toMoney(o.shipping) === 0 ? L('უფასო', 'Free') : money(o.shipping)],
    [L('სულ', 'Total'), money(o.total)],
    [L('გადახდა', 'Payment'), PAYMENT_LABEL[o.paymentMethod][locale]],
  ];
}

export function emailOrderConfirmation(o: OrderRecord) {
  const locale = asLocale(o.locale);
  sendEmail({
    to: o.email,
    ...compose(
      locale === 'ka'
        ? {
            subject: `შეკვეთა ${o.orderNumber} მიღებულია`,
            heading: 'გმადლობთ შეკვეთისთვის!',
            paragraphs: [`თქვენი შეკვეთა ${o.orderNumber} მიღებულია. გაცნობებთ, როცა გამოგიგზავნით.`],
            rows: orderRows(o, locale),
            button: { label: 'შეკვეთის ნახვა', url: orderUrl(o) },
          }
        : {
            subject: `Order ${o.orderNumber} received`,
            heading: 'Thank you for your order!',
            paragraphs: [`We’ve received your order ${o.orderNumber}. We’ll let you know when it ships.`],
            rows: orderRows(o, locale),
            button: { label: 'View order', url: orderUrl(o) },
          },
    ),
  });
}

const STATUS_TEXT: Partial<Record<OrderStatus, Record<Locale, { subject: string; text: string }>>> = {
  SHIPPED: {
    ka: { subject: 'გამოგზავნილია', text: 'თქვენი შეკვეთა გზაშია.' },
    en: { subject: 'shipped', text: 'Your order is on its way.' },
  },
  DELIVERED: {
    ka: { subject: 'ჩაბარებულია', text: 'თქვენი შეკვეთა ჩაბარებულია. გმადლობთ, რომ ჩვენთან იყიდეთ!' },
    en: { subject: 'delivered', text: 'Your order has been delivered. Thank you for shopping with us!' },
  },
  CANCELLED: {
    ka: { subject: 'გაუქმებულია', text: 'თქვენი შეკვეთა გაუქმდა. კითხვების შემთხვევაში უპასუხეთ ამ წერილს ან დაგვირეკეთ.' },
    en: { subject: 'cancelled', text: 'Your order has been cancelled. If you have questions, reply to this email or call us.' },
  },
};

export function emailOrderStatus(o: OrderRecord) {
  const locale = asLocale(o.locale);
  const content = STATUS_TEXT[o.status]?.[locale];
  if (!content) return;
  const title = locale === 'ka' ? `შეკვეთა ${o.orderNumber} ${content.subject}` : `Order ${o.orderNumber} ${content.subject}`;
  sendEmail({
    to: o.email,
    replyTo: STORE.supportEmail,
    ...compose({
      subject: title,
      heading: title,
      paragraphs: [content.text],
      button: { label: locale === 'ka' ? 'შეკვეთის ნახვა' : 'View order', url: orderUrl(o) },
    }),
  });
}

export function emailPasswordReset(to: string, url: string, locale: Locale) {
  sendEmail({
    to,
    ...compose(
      locale === 'ka'
        ? {
            subject: 'პაროლის აღდგენა',
            heading: 'პაროლის აღდგენა',
            paragraphs: ['ახალი პაროლის დასაყენებლად დააჭირეთ ღილაკს. ბმული 1 საათის განმავლობაში მოქმედებს.', 'თუ ეს თქვენ არ მოგითხოვიათ, უბრალოდ არ მიაქციოთ ამ წერილს ყურადღება.'],
            button: { label: 'ახალი პაროლის დაყენება', url },
          }
        : {
            subject: 'Reset your password',
            heading: 'Reset your password',
            paragraphs: ['Use the button to choose a new password. The link works for 1 hour.', 'If you didn’t ask for this, you can ignore this email.'],
            button: { label: 'Choose a new password', url },
          },
    ),
  });
}

/* ------------------------- To the shop ------------------------- */

export function emailAdminAboutOrder(o: OrderRecord) {
  if (!env.NOTIFY_EMAIL) return;
  const a = o.shippingAddress as Record<string, string | null>;
  sendEmail({
    to: env.NOTIFY_EMAIL,
    replyTo: o.email,
    ...compose({
      subject: `ახალი შეკვეთა ${o.orderNumber} · ${money(o.total)}`,
      heading: `ახალი შეკვეთა ${o.orderNumber}`,
      paragraphs: [
        [a.fullName, a.phone, o.email, [a.line1, a.line2, a.city].filter(Boolean).join(', ')].filter(Boolean).join('\n'),
        ...(o.notes ? [`შენიშვნა: ${o.notes}`] : []),
      ],
      rows: orderRows(o, 'ka'),
      button: { label: 'ადმინ პანელში გახსნა', url: `${env.CLIENT_ORIGIN}/admin/orders/${o.id}` },
    }),
  });
}

export function emailAdminAboutLatePayment(o: OrderRecord) {
  if (!env.NOTIFY_EMAIL) return;
  sendEmail({
    to: env.NOTIFY_EMAIL,
    replyTo: o.email,
    ...compose({
      subject: `ყურადღება: გაუქმებული შეკვეთა ${o.orderNumber} გადახდილია`,
      heading: `გაუქმებული შეკვეთა ${o.orderNumber} გადახდილია`,
      paragraphs: [`მომხმარებელმა ${money(o.total)} მას შემდეგ გადაიხადა, რაც შეკვეთა უკვე გაუქმებული იყო. დააბრუნეთ თანხა ან აღადგინეთ შეკვეთა ადმინ პანელიდან.`],
      button: { label: 'ადმინ პანელში გახსნა', url: `${env.CLIENT_ORIGIN}/admin/orders/${o.id}` },
    }),
  });
}

export function emailAdminAboutMessage(m: ContactInput) {
  if (!env.NOTIFY_EMAIL) return;
  sendEmail({
    to: env.NOTIFY_EMAIL,
    replyTo: m.email,
    ...compose({ subject: `შეტყობინება საიტიდან: ${m.subject}`, heading: m.subject, paragraphs: [`${m.name} (${m.email})`, m.message] }),
  });
}
