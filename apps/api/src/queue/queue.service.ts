import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  displaySlide,
  store,
  storeSetting,
  ticket,
  ticketEvent,
  type Ticket,
} from '../db/schema.js';
import { EventsService } from './events.service.js';
import {
  businessDate,
  canApply,
  initialSortKey,
  reentrySortKey,
  suggest,
  ticketNumber,
  type CallMode,
  type StaffAction,
  type TicketStatus,
} from './queue.logic.js';

type Db = NodePgDatabase;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type TicketType = 'dine_in' | 'take_away';

export interface NewTicket {
  type: TicketType;
  customerName: string;
  customerPhone: string;
  pax: number | null;
}

const MISSED_CHECK_MS = 30_000;

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(QueueService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectDrizzle() private readonly db: Db,
    private readonly events: EventsService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      this.expireMissed().catch((e: unknown) => this.log.error(e));
    }, MISSED_CHECK_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Phase 1 runs a single store. */
  async store() {
    const [s] = await this.db
      .select()
      .from(store)
      .orderBy(asc(store.id))
      .limit(1);
    if (!s) throw new NotFoundException('Store not configured');
    return s;
  }

  async settings(storeId: number) {
    const [s] = await this.db
      .select()
      .from(storeSetting)
      .where(eq(storeSetting.storeId, storeId));
    return (
      s ?? {
        storeId,
        gracePeriodSec: 300,
        reentryOffset: 3,
        defaultCallMode: 'sequential' as const,
      }
    );
  }

  private async today(storeId?: number) {
    const s = storeId
      ? (await this.db.select().from(store).where(eq(store.id, storeId)))[0]
      : await this.store();
    if (!s) throw new NotFoundException('Store not found');
    return { store: s, date: businessDate(new Date(), s.timezone) };
  }

  async create(input: NewTicket): Promise<Ticket> {
    const { store: s, date } = await this.today();
    const row = await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${s.id})`);
      const [{ max }] = await tx
        .select({ max: sql<number>`coalesce(max(${ticket.seq}), 0)` })
        .from(ticket)
        .where(and(eq(ticket.storeId, s.id), eq(ticket.businessDate, date)));
      const seq = Number(max) + 1;
      const [created] = await tx
        .insert(ticket)
        .values({
          storeId: s.id,
          businessDate: date,
          seq,
          number: ticketNumber(s.code, seq),
          type: input.type,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          pax: input.type === 'dine_in' ? input.pax : null,
          sortKey: initialSortKey(seq),
        })
        .returning();
      await tx
        .insert(ticketEvent)
        .values({ ticketId: created.id, action: 'created' });
      return created;
    });
    this.events.emit();
    return row;
  }

  private async waitingLine(
    exec: Db | Tx,
    storeId: number,
    date: string,
    type: TicketType,
  ) {
    return exec
      .select({ id: ticket.id, pax: ticket.pax, sortKey: ticket.sortKey })
      .from(ticket)
      .where(
        and(
          eq(ticket.storeId, storeId),
          eq(ticket.businessDate, date),
          eq(ticket.type, type),
          eq(ticket.status, 'waiting'),
        ),
      )
      .orderBy(asc(ticket.sortKey));
  }

  async byToken(token: string): Promise<Ticket> {
    if (!/^[0-9a-f-]{36}$/i.test(token)) throw new NotFoundException();
    const [t] = await this.db
      .select()
      .from(ticket)
      .where(eq(ticket.publicToken, token));
    if (!t) throw new NotFoundException('Tiket tidak ditemukan');
    return t;
  }

  /** What the customer sees on the e-ticket page. Never includes the phone number. */
  async publicView(token: string) {
    await this.expireMissed();
    const t = await this.byToken(token);
    const s = await this.store();
    const line =
      t.status === 'waiting'
        ? await this.waitingLine(this.db, t.storeId, t.businessDate, t.type)
        : [];
    const ahead = line.findIndex((w) => w.id === t.id);
    const nowCalling = await this.db
      .select({ number: ticket.number })
      .from(ticket)
      .where(
        and(
          eq(ticket.storeId, t.storeId),
          eq(ticket.businessDate, t.businessDate),
          eq(ticket.type, t.type),
          eq(ticket.status, 'called'),
        ),
      )
      .orderBy(desc(ticket.calledAt))
      .limit(3);
    return {
      storeName: s.name,
      token: t.publicToken,
      number: t.number,
      type: t.type,
      pax: t.pax,
      status: t.status,
      customerName: t.customerName,
      businessDate: t.businessDate,
      createdAt: t.createdAt,
      calledAt: t.calledAt,
      tableLabel: t.tableLabel,
      printCount: t.printCount,
      ahead: ahead >= 0 ? ahead : null,
      nowCalling: nowCalling.map((n) => n.number),
    };
  }

  async cancelByCustomer(token: string): Promise<void> {
    const t = await this.byToken(token);
    const [u] = await this.db
      .update(ticket)
      .set({ status: 'cancelled', finishedAt: new Date() })
      .where(and(eq(ticket.id, t.id), eq(ticket.status, 'waiting')))
      .returning({ id: ticket.id });
    if (!u) throw new ConflictException('Antrean tidak bisa dibatalkan');
    await this.db.insert(ticketEvent).values({
      ticketId: t.id,
      action: 'cancelled',
      meta: { by: 'customer' },
    });
    this.events.emit();
  }

  /** First print from the kiosk. Any later print is a staff reprint. */
  async printFirst(token: string): Promise<Ticket> {
    const t = await this.byToken(token);
    const [u] = await this.db
      .update(ticket)
      .set({ printCount: 1 })
      .where(and(eq(ticket.id, t.id), eq(ticket.printCount, 0)))
      .returning();
    if (!u)
      throw new ConflictException(
        'Tiket sudah pernah dicetak. Minta staf untuk cetak ulang.',
      );
    await this.db
      .insert(ticketEvent)
      .values({ ticketId: t.id, action: 'printed', meta: { by: 'kiosk' } });
    return u;
  }

  async staffPrint(
    storeId: number,
    id: number,
    actorUserId: number,
  ): Promise<Ticket> {
    const [u] = await this.db
      .update(ticket)
      .set({ printCount: sql`${ticket.printCount} + 1` })
      .where(and(eq(ticket.id, id), eq(ticket.storeId, storeId)))
      .returning();
    if (!u) throw new NotFoundException();
    await this.db.insert(ticketEvent).values({
      ticketId: id,
      action: u.printCount === 1 ? 'printed' : 'reprinted',
      actorUserId,
    });
    return u;
  }

  /** All of today's tickets for the staff console. */
  async board(storeId: number) {
    await this.expireMissed();
    const { date } = await this.today(storeId);
    const tickets = await this.db
      .select()
      .from(ticket)
      .where(and(eq(ticket.storeId, storeId), eq(ticket.businessDate, date)))
      .orderBy(asc(ticket.sortKey));
    return {
      businessDate: date,
      settings: await this.settings(storeId),
      tickets,
    };
  }

  async suggestFor(
    storeId: number,
    type: TicketType,
    mode: CallMode,
    size?: number,
  ): Promise<number[]> {
    const { date } = await this.today(storeId);
    const line = await this.waitingLine(this.db, storeId, date, type);
    return suggest(
      line,
      type === 'take_away' ? 'sequential' : mode,
      type === 'take_away' ? undefined : size,
    );
  }

  async call(
    storeId: number,
    ids: number[],
    actorUserId: number,
    opts: { mode: CallMode; tableLabel?: string },
  ): Promise<Ticket[]> {
    const rows = await this.db.transaction(async (tx) => {
      const out: Ticket[] = [];
      for (const id of ids) {
        out.push(
          await this.apply(tx, storeId, id, 'call', actorUserId, {
            mode: opts.mode,
            tableLabel: opts.tableLabel ?? null,
          }),
        );
      }
      return out;
    });
    this.events.emit();
    return rows;
  }

  async act(
    storeId: number,
    id: number,
    action: Exclude<StaffAction, 'call'>,
    actorUserId: number,
  ): Promise<Ticket> {
    const row = await this.db.transaction((tx) =>
      this.apply(tx, storeId, id, action, actorUserId, {}),
    );
    this.events.emit();
    return row;
  }

  private async apply(
    tx: Tx,
    storeId: number,
    id: number,
    action: StaffAction,
    actorUserId: number | null,
    meta: { mode?: CallMode; tableLabel?: string | null },
  ): Promise<Ticket> {
    const [t] = await tx
      .select()
      .from(ticket)
      .where(and(eq(ticket.id, id), eq(ticket.storeId, storeId)))
      .for('update');
    if (!t) throw new NotFoundException(`Tiket ${id} tidak ditemukan`);
    if (!canApply(action, t.status as TicketStatus)) {
      throw new ConflictException(
        `${t.number} sedang berstatus ${t.status}, tidak bisa ${action}`,
      );
    }
    const now = new Date();
    let patch: Partial<Ticket>;
    switch (action) {
      case 'call':
        patch = {
          status: 'called',
          calledAt: now,
          tableLabel: meta.tableLabel ?? null,
        };
        break;
      case 'recall':
        patch = { calledAt: now };
        break;
      case 'done':
        patch = { status: 'done', finishedAt: now };
        break;
      case 'missed':
        patch = { status: 'missed' };
        break;
      case 'cancel':
        patch = { status: 'cancelled', finishedAt: now };
        break;
      case 'reenter': {
        if (t.reentered)
          throw new ConflictException(`${t.number} sudah pernah masuk lagi`);
        const { reentryOffset } = await this.settings(storeId);
        const line = await this.waitingLine(
          tx,
          storeId,
          t.businessDate,
          t.type,
        );
        patch = {
          status: 'waiting',
          reentered: true,
          calledAt: null,
          tableLabel: null,
          sortKey: reentrySortKey(line, reentryOffset, initialSortKey(t.seq)),
        };
        break;
      }
    }
    const [u] = await tx
      .update(ticket)
      .set(patch)
      .where(eq(ticket.id, id))
      .returning();
    const eventAction =
      action === 'call'
        ? 'called'
        : action === 'recall'
          ? 'recalled'
          : action === 'reenter'
            ? 'reentered'
            : action === 'cancel'
              ? 'cancelled'
              : action;
    await tx.insert(ticketEvent).values({
      ticketId: id,
      action: eventAction,
      actorUserId,
      meta:
        action === 'call'
          ? { mode: meta.mode, tableLabel: meta.tableLabel }
          : null,
    });
    return u;
  }

  /**
   * Called tickets past the grace period become missed. Returns how many.
   * Runs on a timer and before reads (serverless hosts have no timer).
   */
  async expireMissed(): Promise<number> {
    const res = await this.db.execute<{ id: number }>(sql`
      update ${ticket} t set status = 'missed'
      from ${storeSetting} s
      where s.store_id = t.store_id
        and t.status = 'called'
        and t.called_at < now() - make_interval(secs => s.grace_period_sec)
      returning t.id`);
    const ids = res.rows.map((r) => r.id);
    if (ids.length) {
      await this.db.insert(ticketEvent).values(
        ids.map((ticketId) => ({
          ticketId,
          action: 'missed' as const,
          meta: { by: 'system' },
        })),
      );
      this.events.emit();
    }
    return ids.length;
  }

  /** Public display: who is called now, how many wait, which slides to show. */
  async display() {
    await this.expireMissed();
    const { store: s, date } = await this.today();
    const called = await this.db
      .select({
        number: ticket.number,
        type: ticket.type,
        pax: ticket.pax,
        tableLabel: ticket.tableLabel,
        calledAt: ticket.calledAt,
      })
      .from(ticket)
      .where(
        and(
          eq(ticket.storeId, s.id),
          eq(ticket.businessDate, date),
          eq(ticket.status, 'called'),
        ),
      )
      .orderBy(desc(ticket.calledAt))
      .limit(8);
    const counts = await this.db
      .select({ type: ticket.type, n: sql<number>`count(*)::int` })
      .from(ticket)
      .where(
        and(
          eq(ticket.storeId, s.id),
          eq(ticket.businessDate, date),
          eq(ticket.status, 'waiting'),
        ),
      )
      .groupBy(ticket.type);
    const slides = await this.db
      .select({
        id: displaySlide.id,
        mediaType: displaySlide.mediaType,
        url: displaySlide.url,
        durationSec: displaySlide.durationSec,
      })
      .from(displaySlide)
      .where(and(eq(displaySlide.storeId, s.id), eq(displaySlide.active, true)))
      .orderBy(asc(displaySlide.sort), asc(displaySlide.id));
    const waiting = { dine_in: 0, take_away: 0 };
    for (const c of counts) waiting[c.type] = c.n;
    return { storeName: s.name, storeCode: s.code, called, waiting, slides };
  }
}
