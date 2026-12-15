import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { HandleUploadBody } from '@vercel/blob/client';
import { z } from 'zod';
import { MinRole, type AuthedRequest } from '../auth/auth.guard.js';
import { QueueService } from '../queue/queue.service.js';
import { businessDate } from '../queue/queue.logic.js';
import { AdminService } from './admin.service.js';
import {
  MEDIA_NAME,
  MEDIA_URL_PREFIX,
  mediaKind,
  uploadToken,
} from './media.js';

const settingsSchema = z.object({
  gracePeriodSec: z.number().int().min(30).max(3600),
  reentryOffset: z.number().int().min(0).max(50),
  defaultCallMode: z.enum(['sequential', 'by_pax', 'batch']),
});
const newSlideSchema = z.object({
  name: z.string().regex(MEDIA_NAME, 'Nama file tidak valid'),
  durationSec: z.number().int().min(2).max(300).default(8),
});
const slidePatchSchema = z.object({
  durationSec: z.number().int().min(2).max(300).optional(),
  sort: z.number().int().min(0).max(10_000).optional(),
  active: z.boolean().optional(),
});
const newUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,30}$/,
      'Username 3–30 huruf kecil, angka, titik, minus',
    ),
  password: z.string().min(8, 'Password minimal 8 karakter').max(200),
  role: z.enum(['staff', 'admin']),
});
const userPatchSchema = z.object({
  password: z
    .string()
    .min(8, 'Password minimal 8 karakter')
    .max(200)
    .optional(),
  role: z.enum(['staff', 'admin']).optional(),
  active: z.boolean().optional(),
});
const reportSchema = z.object({ date: z.iso.date().optional() });

@Controller('admin')
@MinRole('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly queue: QueueService,
  ) {}

  @Get('settings')
  settings(@Req() req: AuthedRequest) {
    return this.queue.settings(req.user.storeId);
  }

  @Put('settings')
  updateSettings(
    @Req() req: AuthedRequest,
    @Body({ schema: settingsSchema }) body: z.infer<typeof settingsSchema>,
  ) {
    return this.admin.updateSettings(req.user.storeId, body);
  }

  @Get('slides')
  slides(@Req() req: AuthedRequest) {
    return this.admin.slides(req.user.storeId);
  }

  /** Browser uploads go straight to Blob; this only hands out the token. */
  @Post('slides/upload')
  @HttpCode(200)
  async slideUpload(@Req() req: AuthedRequest) {
    try {
      return await uploadToken(req, req.body as HandleUploadBody);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  /** Registers a slide after its file was uploaded to Blob. */
  @Post('slides')
  addSlide(
    @Req() req: AuthedRequest,
    @Body({ schema: newSlideSchema }) body: z.infer<typeof newSlideSchema>,
  ) {
    return this.admin.addSlide(
      req.user.storeId,
      MEDIA_URL_PREFIX + body.name,
      mediaKind(body.name),
      body.durationSec,
    );
  }

  @Patch('slides/:id')
  updateSlide(
    @Req() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: slidePatchSchema }) body: z.infer<typeof slidePatchSchema>,
  ) {
    return this.admin.updateSlide(req.user.storeId, id, body);
  }

  @Delete('slides/:id')
  @HttpCode(204)
  deleteSlide(
    @Req() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.admin.deleteSlide(req.user.storeId, id);
  }

  @Get('users')
  users(@Req() req: AuthedRequest) {
    return this.admin.users(req.user.storeId);
  }

  @Post('users')
  createUser(
    @Req() req: AuthedRequest,
    @Body({ schema: newUserSchema }) body: z.infer<typeof newUserSchema>,
  ) {
    return this.admin.createUser(req.user.storeId, body);
  }

  @Patch('users/:id')
  updateUser(
    @Req() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: userPatchSchema }) body: z.infer<typeof userPatchSchema>,
  ) {
    return this.admin.updateUser(req.user.storeId, req.user.id, id, body);
  }

  @Get('reports/daily')
  async report(
    @Req() req: AuthedRequest,
    @Query({ schema: reportSchema }) q: z.infer<typeof reportSchema>,
  ) {
    const s = await this.queue.store();
    return this.admin.report(
      req.user.storeId,
      q.date ?? businessDate(new Date(), s.timezone),
    );
  }
}
