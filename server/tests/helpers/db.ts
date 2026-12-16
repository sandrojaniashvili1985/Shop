import { prisma } from '../../src/lib/prisma';

/** Empties every application table in the test database. */
export async function resetDb() {
  const url = process.env.DATABASE_URL ?? '';
  if (process.env.NODE_ENV !== 'test' || !url.includes('test')) {
    throw new Error(`Refusing to truncate a non-test database (${url.replace(/\/\/.*@/, '//***@')})`);
  }
  const tables = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  if (!tables.length) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export { prisma };
