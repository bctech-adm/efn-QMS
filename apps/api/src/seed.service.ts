import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { randomBytes } from 'node:crypto';
import { appUser, store, storeSetting } from './db/schema.js';
import { hashPassword } from './auth/password.js';

/** First start on an empty database: create the store and the first admin. */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly log = new Logger(SeedService.name);

  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async onApplicationBootstrap(): Promise<void> {
    let [s] = await this.db.select().from(store).limit(1);
    if (!s) {
      [s] = await this.db
        .insert(store)
        .values({ code: 'OK', name: 'Oriental Kopi', timezone: 'Asia/Jakarta' })
        .returning();
      await this.db.insert(storeSetting).values({ storeId: s.id });
      this.log.log(`Created store ${s.code} (${s.name})`);
    }
    const [anyUser] = await this.db
      .select({ id: appUser.id })
      .from(appUser)
      .limit(1);
    if (!anyUser) {
      const fromEnv = process.env.ADMIN_INITIAL_PASSWORD;
      const password = fromEnv || randomBytes(9).toString('base64url');
      await this.db
        .insert(appUser)
        .values({
          storeId: s.id,
          username: 'admin',
          role: 'admin',
          passwordHash: await hashPassword(password),
        });
      this.log.warn(
        fromEnv
          ? 'Created user "admin" with ADMIN_INITIAL_PASSWORD. Change it after first login.'
          : `Created user "admin" with one-time password: ${password}  (shown once; change it after first login)`,
      );
    }
  }
}
