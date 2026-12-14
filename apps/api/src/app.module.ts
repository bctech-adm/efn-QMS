import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AdminController } from './admin/admin.controller.js';
import { AdminService } from './admin/admin.service.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { AuthService } from './auth/auth.service.js';
import { databaseUrl } from './db/url.js';
import { HealthController } from './health.controller.js';
import { EventsService } from './queue/events.service.js';
import { PublicController } from './queue/public.controller.js';
import { QueueService } from './queue/queue.service.js';
import { StaffController } from './queue/staff.controller.js';
import { SeedService } from './seed.service.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: databaseUrl() }),
    }),
  ],
  controllers: [
    AppController,
    HealthController,
    AuthController,
    PublicController,
    StaffController,
    AdminController,
  ],
  providers: [
    AppService,
    AuthService,
    EventsService,
    QueueService,
    AdminService,
    SeedService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
