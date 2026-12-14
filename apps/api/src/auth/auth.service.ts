import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { randomBytes } from 'node:crypto';
import { appUser, session, type AppUser } from '../db/schema.js';
import { verifyPassword } from './password.js';

export const SESSION_COOKIE = 'qsid';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // one shift

export type SessionUser = Pick<AppUser, 'id' | 'storeId' | 'username' | 'role'>;

@Injectable()
export class AuthService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async login(
    username: string,
    password: string,
  ): Promise<{ sid: string; user: SessionUser } | null> {
    const [u] = await this.db
      .select()
      .from(appUser)
      .where(eq(appUser.username, username));
    if (!u || !u.active || !(await verifyPassword(password, u.passwordHash)))
      return null;
    await this.db.delete(session).where(lt(session.expiresAt, new Date()));
    const sid = randomBytes(32).toString('base64url');
    await this.db
      .insert(session)
      .values({
        id: sid,
        userId: u.id,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      });
    return {
      sid,
      user: {
        id: u.id,
        storeId: u.storeId,
        username: u.username,
        role: u.role,
      },
    };
  }

  async userForSession(sid: string): Promise<SessionUser | null> {
    const [row] = await this.db
      .select({
        id: appUser.id,
        storeId: appUser.storeId,
        username: appUser.username,
        role: appUser.role,
      })
      .from(session)
      .innerJoin(appUser, eq(appUser.id, session.userId))
      .where(
        and(
          eq(session.id, sid),
          gt(session.expiresAt, new Date()),
          eq(appUser.active, true),
        ),
      );
    return row ?? null;
  }

  async logout(sid: string): Promise<void> {
    await this.db.delete(session).where(eq(session.id, sid));
  }

  async revokeUser(userId: number): Promise<void> {
    await this.db.delete(session).where(eq(session.userId, userId));
  }
}

export function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  for (const part of header?.split(';') ?? []) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}
