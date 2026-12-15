import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { runMigrations } from './db/migrate.js';
import { loadRootEnv } from './db/url.js';

/** Builds the app; shared by `main.ts` (server) and `api/index.js` (Vercel). */
export async function createApp(): Promise<INestApplication> {
  loadRootEnv();
  // On Vercel migrations run in the build step (`vercel-build`), not per cold start.
  if (!process.env.VERCEL) await runMigrations();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  return app;
}
