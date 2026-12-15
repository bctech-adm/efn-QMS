import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { runMigrations } from './db/migrate.js';
import { loadRootEnv } from './db/url.js';

async function bootstrap() {
  loadRootEnv();
  // On Vercel migrations run in the build step (`vercel-build`), not per cold start.
  if (!process.env.VERCEL) await runMigrations();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
