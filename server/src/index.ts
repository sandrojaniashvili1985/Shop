import { createApp } from './app';
import { env } from './config/env';
import { bootstrap } from './lib/bootstrap';
import { prisma } from './lib/prisma';
import { closeExpiredPayments } from './modules/payments/payments.service';

const app = createApp();

await bootstrap();

const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

setInterval(() => {
  void closeExpiredPayments().catch((err) => console.error('[payments] Closing expired payments failed', err));
}, 5 * 60_000).unref();

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down…`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
