import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['staff', 'admin']);
export const callMode = pgEnum('call_mode', ['sequential', 'by_pax', 'batch']);
export const ticketType = pgEnum('ticket_type', ['dine_in', 'take_away']);
export const ticketStatus = pgEnum('ticket_status', [
  'waiting',
  'called',
  'done',
  'missed',
  'cancelled',
]);
export const ticketAction = pgEnum('ticket_action', [
  'created',
  'called',
  'recalled',
  'done',
  'missed',
  'reentered',
  'cancelled',
  'printed',
  'reprinted',
]);
export const mediaType = pgEnum('media_type', ['image', 'video']);

const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const store = pgTable('store', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull().default('Asia/Jakarta'),
  createdAt: createdAt(),
});

export const storeSetting = pgTable('store_setting', {
  storeId: integer('store_id')
    .primaryKey()
    .references(() => store.id),
  gracePeriodSec: integer('grace_period_sec').notNull().default(300),
  reentryOffset: integer('reentry_offset').notNull().default(3),
  defaultCallMode: callMode('default_call_mode')
    .notNull()
    .default('sequential'),
});

export const appUser = pgTable('app_user', {
  id: serial('id').primaryKey(),
  storeId: integer('store_id')
    .notNull()
    .references(() => store.id),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRole('role').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: createdAt(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => appUser.id),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const ticket = pgTable(
  'ticket',
  {
    id: serial('id').primaryKey(),
    storeId: integer('store_id')
      .notNull()
      .references(() => store.id),
    businessDate: date('business_date').notNull(),
    seq: integer('seq').notNull(),
    number: text('number').notNull(),
    type: ticketType('type').notNull(),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    pax: integer('pax'),
    status: ticketStatus('status').notNull().default('waiting'),
    sortKey: numeric('sort_key', { mode: 'number' }).notNull(),
    reentered: boolean('reentered').notNull().default(false),
    tableLabel: text('table_label'),
    publicToken: uuid('public_token').notNull().unique().defaultRandom(),
    printCount: integer('print_count').notNull().default(0),
    createdAt: createdAt(),
    calledAt: timestamp('called_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    unique('ticket_store_date_seq').on(t.storeId, t.businessDate, t.seq),
    index('ticket_queue_idx').on(
      t.storeId,
      t.businessDate,
      t.status,
      t.sortKey,
    ),
    check(
      'ticket_pax_by_type',
      sql`(${t.type} = 'dine_in' AND ${t.pax} > 0) OR (${t.type} = 'take_away' AND ${t.pax} IS NULL)`,
    ),
  ],
);

export const ticketEvent = pgTable(
  'ticket_event',
  {
    id: serial('id').primaryKey(),
    ticketId: integer('ticket_id')
      .notNull()
      .references(() => ticket.id),
    action: ticketAction('action').notNull(),
    actorUserId: integer('actor_user_id').references(() => appUser.id),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    meta: jsonb('meta'),
  },
  (t) => [index('ticket_event_ticket_idx').on(t.ticketId)],
);

export const displaySlide = pgTable('display_slide', {
  id: serial('id').primaryKey(),
  storeId: integer('store_id')
    .notNull()
    .references(() => store.id),
  mediaType: mediaType('media_type').notNull(),
  url: text('url').notNull(),
  durationSec: integer('duration_sec').notNull().default(10),
  sort: integer('sort').notNull().default(0),
  active: boolean('active').notNull().default(true),
});

export type Ticket = typeof ticket.$inferSelect;
export type AppUser = typeof appUser.$inferSelect;
export type StoreSetting = typeof storeSetting.$inferSelect;
