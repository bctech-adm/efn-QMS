import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { resolve } from 'node:path';
import { databaseUrl } from './url.js';

/** Applies pending SQL migrations from `drizzle/` (cwd = app root, locally and in the image). */
export async function runMigrations(): Promise<void> {
  const db = drizzle(databaseUrl());
  try {
    await migrate(db, { migrationsFolder: resolve('drizzle') });
  } finally {
    await db.$client.end();
  }
}
