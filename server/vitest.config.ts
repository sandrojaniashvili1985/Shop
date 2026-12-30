import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(root, '.env');
const fileEnv = existsSync(envFile) ? (parseEnv(readFileSync(envFile, 'utf8')) as Record<string, string>) : {};
const merged = { ...fileEnv, ...process.env } as Record<string, string | undefined>;

const testDatabaseUrl = merged.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL must be set (server/.env or environment) to run tests');
// Make it visible to globalSetup (runs in the main process, where `test.env` is not applied).
process.env.TEST_DATABASE_URL = testDatabaseUrl;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    globalSetup: ['./tests/globalSetup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      CLIENT_ORIGIN: merged.CLIENT_ORIGIN ?? 'http://localhost:5173',
      JWT_ACCESS_SECRET: merged.JWT_ACCESS_SECRET ?? 'test-access-secret-change-me-please',
      JWT_REFRESH_SECRET: merged.JWT_REFRESH_SECRET ?? 'test-refresh-secret-change-me-please',
      // Never the developer's real bank or mail settings. The payment tests start their own imitation of the bank.
      BOG_CLIENT_ID: '',
      BOG_CLIENT_SECRET: '',
      BOG_INSTALLMENT_ENABLED: '',
      BOG_API_URL: '',
      BOG_AUTH_URL: '',
      BOG_CALLBACK_PUBLIC_KEY: '',
      RESEND_API_KEY: '',
      EMAIL_FROM: '',
      NOTIFY_EMAIL: 'shop@example.com',
      COD_ENABLED: 'true',
      UPLOADS_DIR: '',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    },
  },
});
