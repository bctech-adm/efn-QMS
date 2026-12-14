import { defineConfig } from 'drizzle-kit';
import { databaseUrl, loadRootEnv } from './src/db/url.js';

loadRootEnv();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: databaseUrl() },
});
