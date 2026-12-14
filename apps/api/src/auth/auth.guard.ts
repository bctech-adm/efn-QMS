import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  AuthService,
  readCookie,
  SESSION_COOKIE,
  type SessionUser,
} from './auth.service.js';

export type Role = 'staff' | 'admin';
const ROLE_KEY = 'role';
/** Minimum role for a controller or route. Admin can do everything staff can. */
export const MinRole = (role: Role) => SetMetadata(ROLE_KEY, role);

export type AuthedRequest = Request & { user: SessionUser };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const role = this.reflector.getAllAndOverride<Role | undefined>(ROLE_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!role) return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const sid = readCookie(req.headers.cookie, SESSION_COOKIE);
    const user = sid ? await this.auth.userForSession(sid) : null;
    if (!user) throw new UnauthorizedException();
    if (role === 'admin' && user.role !== 'admin')
      throw new ForbiddenException();
    req.user = user;
    return true;
  }
}
