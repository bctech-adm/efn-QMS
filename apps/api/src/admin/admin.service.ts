import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { appUser, displaySlide, storeSetting } from '../db/schema.js';
import { AuthService } from '../auth/auth.service.js';
import { hashPassword } from '../auth/password.js';
import { EventsService } from '../queue/events.service.js';
import { deleteMedia } from './media.js';

export interface SettingsInput {
  gracePeriodSec: number;
  reentryOffset: number;
  defaultCallMode: 'sequential' | 'by_pax' | 'batch';
}

@Injectable()
export class AdminService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly auth: AuthService,
    private readonly events: EventsService,
  ) {}

  async updateSettings(storeId: number, input: SettingsInput) {
    const [row] = await this.db
      .insert(storeSetting)
      .values({ storeId, ...input })
      .onConflictDoUpdate({ target: storeSetting.storeId, set: input })
      .returning();
    this.events.emit();
    return row;
  }

  slides(storeId: number) {
    return this.db
      .select()
      .from(displaySlide)
      .where(eq(displaySlide.storeId, storeId))
      .orderBy(asc(displaySlide.sort), asc(displaySlide.id));
  }

  async addSlide(
    storeId: number,
    url: string,
    mediaType: 'image' | 'video',
    durationSec: number,
  ) {
    const [{ next }] = await this.db
      .select({ next: sql<number>`coalesce(max(${displaySlide.sort}), 0) + 1` })
      .from(displaySlide)
      .where(eq(displaySlide.storeId, storeId));
    const [row] = await this.db
      .insert(displaySlide)
      .values({ storeId, url, mediaType, durationSec, sort: Number(next) })
      .returning();
    this.events.emit();
    return row;
  }

  async updateSlide(
    storeId: number,
    id: number,
    patch: { durationSec?: number; sort?: number; active?: boolean },
  ) {
    const [row] = await this.db
      .update(displaySlide)
      .set(patch)
      .where(and(eq(displaySlide.id, id), eq(displaySlide.storeId, storeId)))
      .returning();
    if (!row) throw new NotFoundException();
    this.events.emit();
    return row;
  }

  async deleteSlide(storeId: number, id: number) {
    const [row] = await this.db
      .delete(displaySlide)
      .where(and(eq(displaySlide.id, id), eq(displaySlide.storeId, storeId)))
      .returning();
    if (!row) throw new NotFoundException();
    await deleteMedia(row.url);
    this.events.emit();
  }

  users(storeId: number) {
    return this.db
      .select({
        id: appUser.id,
        username: appUser.username,
        role: appUser.role,
        active: appUser.active,
        createdAt: appUser.createdAt,
      })
      .from(appUser)
      .where(eq(appUser.storeId, storeId))
      .orderBy(asc(appUser.username));
  }

  async createUser(
    storeId: number,
    input: { username: string; password: string; role: 'staff' | 'admin' },
  ) {
    const [exists] = await this.db
      .select({ id: appUser.id })
      .from(appUser)
      .where(eq(appUser.username, input.username));
    if (exists) throw new ConflictException('Username sudah dipakai');
    const [row] = await this.db
      .insert(appUser)
      .values({
        storeId,
        username: input.username,
        role: input.role,
        passwordHash: await hashPassword(input.password),
      })
      .returning({
        id: appUser.id,
        username: appUser.username,
        role: appUser.role,
        active: appUser.active,
      });
    return row;
  }

  async updateUser(
    storeId: number,
    actorId: number,
    id: number,
    input: { password?: string; role?: 'staff' | 'admin'; active?: boolean },
  ) {
    if (id === actorId && (input.active === false || input.role === 'staff')) {
      throw new ConflictException(
        'Tidak bisa menonaktifkan atau menurunkan akun sendiri',
      );
    }
    const patch: Partial<typeof appUser.$inferInsert> = {};
    if (input.role) patch.role = input.role;
    if (input.active !== undefined) patch.active = input.active;
    if (input.password) patch.passwordHash = await hashPassword(input.password);
    const [row] = await this.db
      .update(appUser)
      .set(patch)
      .where(and(eq(appUser.id, id), eq(appUser.storeId, storeId)))
      .returning({
        id: appUser.id,
        username: appUser.username,
        role: appUser.role,
        active: appUser.active,
      });
    if (!row) throw new NotFoundException();
    if (input.password || input.active === false)
      await this.auth.revokeUser(id);
    return row;
  }

  /** Daily summary; durations in seconds. */
  async report(storeId: number, date: string) {
    const byStatus = await this.db.execute<{
      type: string;
      status: string;
      n: number;
    }>(sql`
      select type, status, count(*)::int as n from ticket
      where store_id = ${storeId} and business_date = ${date}
      group by type, status order by type, status`);
    const [timing] = (
      await this.db.execute<{
        avg_wait_sec: number | null;
        avg_service_sec: number | null;
        reentered: number;
        missed_events: number;
      }>(sql`
      with t as (select * from ticket where store_id = ${storeId} and business_date = ${date}),
      first_call as (
        select e.ticket_id, min(e.at) as at from ticket_event e join t on t.id = e.ticket_id
        where e.action = 'called' group by e.ticket_id)
      select
        (select round(avg(extract(epoch from fc.at - t.created_at)))::int from t join first_call fc on fc.ticket_id = t.id) as avg_wait_sec,
        (select round(avg(extract(epoch from t.finished_at - t.called_at)))::int from t where t.status = 'done') as avg_service_sec,
        (select count(*)::int from t where t.reentered) as reentered,
        (select count(*)::int from ticket_event e join t on t.id = e.ticket_id where e.action = 'missed') as missed_events`)
    ).rows;
    const reprints = await this.db.execute<{ username: string; n: number }>(sql`
      select u.username, count(*)::int as n from ticket_event e
      join ticket t on t.id = e.ticket_id
      join app_user u on u.id = e.actor_user_id
      where e.action = 'reprinted' and t.store_id = ${storeId} and t.business_date = ${date}
      group by u.username order by n desc`);
    return {
      date,
      byStatus: byStatus.rows,
      avgWaitSec: timing.avg_wait_sec,
      avgServiceSec: timing.avg_service_sec,
      reentered: timing.reentered,
      missed: timing.missed_events,
      reprints: reprints.rows,
    };
  }
}
