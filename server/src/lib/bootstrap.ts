import { randomBytes } from 'node:crypto';
import { env, isProduction } from '../config/env';
import { bogConfigured } from '../modules/payments/bog.client';
import { emailEnabled } from './email';
import { hashPassword, verifyPassword } from './password';
import { prisma } from './prisma';

/** The administrator that `db:seed` creates. Its password is published in this repository. */
const DEMO_ADMIN = { email: 'admin@shop.dev', password: 'Admin123!' };

/** Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD. An existing user is never changed. */
export async function ensureAdmin(email = env.ADMIN_EMAIL?.toLowerCase(), password = env.ADMIN_PASSWORD) {
  if (!email || !password) return;
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) return;
  if (password.length < 10) {
    console.error('[startup] ADMIN_PASSWORD must have at least 10 characters; the administrator was not created');
    return;
  }
  await prisma.user.create({
    data: { email, passwordHash: await hashPassword(password), firstName: 'Admin', lastName: 'Admin', role: 'ADMIN' },
  });
  console.log(`[startup] Administrator ${email} created`);
}

/** Closes the demo administrator once the shop has a real one, so nobody can sign in with the published password. */
export async function lockDemoAdmin() {
  const demo = await prisma.user.findUnique({ where: { email: DEMO_ADMIN.email } });
  if (demo?.role !== 'ADMIN' || !(await verifyPassword(DEMO_ADMIN.password, demo.passwordHash))) return;
  if ((await prisma.user.count({ where: { role: 'ADMIN', id: { not: demo.id } } })) === 0) {
    console.error(
      `[startup] DANGER: anyone can sign in as ${DEMO_ADMIN.email} with the published password. Set ADMIN_EMAIL and ADMIN_PASSWORD, or change its password.`,
    );
    return;
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: demo.id },
      data: { role: 'USER', passwordHash: await hashPassword(randomBytes(32).toString('hex')) },
    }),
    prisma.refreshToken.updateMany({ where: { userId: demo.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  console.warn(`[startup] ${DEMO_ADMIN.email} still had the published password, so the account was locked`);
}

function reportMissingSettings() {
  const missing = [
    !env.CLIENT_ORIGIN.startsWith('https://') && `CLIENT_ORIGIN is ${env.CLIENT_ORIGIN}; it must be the shop's public https address`,
    !env.UPLOADS_DIR && 'UPLOADS_DIR is not set: uploaded photos are lost with every deploy',
    !emailEnabled && 'RESEND_API_KEY / EMAIL_FROM are not set: no emails are sent',
    !env.NOTIFY_EMAIL && 'NOTIFY_EMAIL is not set: the shop is not told about new orders',
    !bogConfigured && 'BOG_CLIENT_ID / BOG_CLIENT_SECRET are not set: online payment is off',
    bogConfigured && env.BOG_ENV === 'sandbox' && 'BOG_ENV is "sandbox": customers cannot really pay',
  ].filter(Boolean);
  for (const line of missing) console.warn(`[startup] ${line}`);
}

export async function bootstrap() {
  await ensureAdmin();
  if (!isProduction) return;
  await lockDemoAdmin();
  reportMissingSettings();
}
