import { env, isProduction, isTest } from '../config/env';

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

/** Emails "sent" while tests run. */
export const testOutbox: Email[] = [];

export const emailEnabled = Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

async function deliver(email: Email) {
  if (isTest) {
    testOutbox.push(email);
    return;
  }
  if (!emailEnabled) {
    console.warn(`[email] Not sent (RESEND_API_KEY / EMAIL_FROM are not set): "${email.subject}"`);
    if (!isProduction) console.info(email.text);
    return;
  }
  // Plain HTTPS: Render's free plan blocks the SMTP ports.
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(email.replyTo && { reply_to: email.replyTo }),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

/** Sends in the background: a mail problem must never break an order or a sign-in. */
export function sendEmail(email: Email) {
  void deliver(email).catch((err) => console.error(`[email] Failed: "${email.subject}"`, err));
}
