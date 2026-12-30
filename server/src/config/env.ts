import { z } from 'zod';

/** Hosting panels often keep a variable with an empty value; treat that as "not set". */
const optional = z.preprocess((v) => (v === '' ? undefined : v), z.string().trim().optional());
const flag = (fallback: boolean) =>
  z.preprocess((v) => (v === '' || v === undefined ? String(fallback) : v), z.enum(['true', 'false'])).transform((v) => v === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  /** Public address of the website, without a trailing slash. Used in emails, bank redirects and the sitemap. */
  CLIENT_ORIGIN: z
    .string()
    .url()
    .default('http://localhost:5173')
    .transform((v) => v.replace(/\/+$/, '')),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),

  /** Folder for uploaded photos. In production it must be on a persistent disk. */
  UPLOADS_DIR: optional,

  /** First administrator, created at start-up when no user has this email. */
  ADMIN_EMAIL: optional,
  ADMIN_PASSWORD: optional,

  RESEND_API_KEY: optional,
  /** e.g. `My Shop <orders@myshop.ge>`; the domain must be verified in Resend. */
  EMAIL_FROM: optional,
  /** Where the shop receives new orders and contact messages. */
  NOTIFY_EMAIL: optional,

  COD_ENABLED: flag(true),

  BOG_ENV: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['production', 'sandbox']).default('production')),
  BOG_CLIENT_ID: optional,
  BOG_CLIENT_SECRET: optional,
  /** Turn on once the bank has activated instalments for the shop. */
  BOG_INSTALLMENT_ENABLED: flag(false),
  /** Overrides for tests, and in case the bank changes its key. */
  BOG_API_URL: optional,
  BOG_AUTH_URL: optional,
  BOG_CALLBACK_PUBLIC_KEY: optional,
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${details}`);
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
