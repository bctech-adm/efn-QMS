import { existsSync } from 'node:fs';

/**
 * Local dev only (cwd = apps/api): loads the monorepo root `.env`.
 * Its DATABASE_URL points at the compose host `db`, which the host machine
 * cannot resolve, so it is rewritten to the published port on localhost.
 * In containers env comes from compose `env_file` and the file is absent.
 */
export function loadRootEnv(): void {
  const file = '../../.env';
  if (!existsSync(file)) return;
  process.loadEnvFile(file);
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    if (url.hostname === 'db') url.hostname = 'localhost';
    process.env.DATABASE_URL = url.toString();
  }
}

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return url;
}
