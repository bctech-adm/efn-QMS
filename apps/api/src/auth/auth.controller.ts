import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { MinRole, type AuthedRequest } from './auth.guard.js';
import {
  AuthService,
  readCookie,
  SESSION_COOKIE,
  SESSION_TTL_MS,
} from './auth.service.js';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(200),
});

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) body: z.infer<typeof loginSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(body.username, body.password);
    if (!result)
      throw new UnauthorizedException('Username atau password salah');
    res.cookie(SESSION_COOKIE, result.sid, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
    return result.user;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const sid = readCookie(req.headers.cookie, SESSION_COOKIE);
    if (sid) await this.auth.logout(sid);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  @Get('me')
  @MinRole('staff')
  me(@Req() req: AuthedRequest) {
    return req.user;
  }
}
