import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Redirect,
  Sse,
  type MessageEvent,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { z } from 'zod';
import { MEDIA_NAME, mediaUrl } from '../admin/media.js';
import { EventsService } from './events.service.js';
import { normalizePhone } from './queue.logic.js';
import { QueueService } from './queue.service.js';

const createSchema = z
  .object({
    type: z.enum(['dine_in', 'take_away']),
    customerName: z.string().trim().min(1, 'Nama wajib diisi').max(60),
    customerPhone: z.string().trim().min(1, 'Nomor HP wajib diisi').max(20),
    pax: z.number().int().min(1).max(50).nullish(),
  })
  .refine((b) => b.type === 'take_away' || b.pax != null, {
    message: 'Jumlah tamu wajib diisi untuk Dine In',
    path: ['pax'],
  });

@Controller('public')
export class PublicController {
  constructor(
    private readonly queue: QueueService,
    private readonly events: EventsService,
  ) {}

  @Get('store')
  async store() {
    const s = await this.queue.store();
    return { name: s.name, code: s.code };
  }

  @Post('tickets')
  async create(
    @Body({ schema: createSchema }) body: z.infer<typeof createSchema>,
  ) {
    const phone = normalizePhone(body.customerPhone);
    if (!phone)
      throw new BadRequestException(
        'Nomor HP tidak valid (contoh: 0812xxxxxxx)',
      );
    const t = await this.queue.create({
      type: body.type,
      customerName: body.customerName,
      customerPhone: phone,
      pax: body.pax ?? null,
    });
    return this.queue.publicView(t.publicToken);
  }

  @Get('tickets/:token')
  view(@Param('token') token: string) {
    return this.queue.publicView(token);
  }

  @Post('tickets/:token/cancel')
  @HttpCode(204)
  cancel(@Param('token') token: string) {
    return this.queue.cancelByCustomer(token);
  }

  @Post('tickets/:token/print')
  @HttpCode(200)
  async print(@Param('token') token: string) {
    await this.queue.printFirst(token);
    return this.queue.publicView(token);
  }

  @Get('display')
  display() {
    return this.queue.display();
  }

  @Sse('events')
  stream(): Observable<MessageEvent> {
    return this.events.stream();
  }

  /** Redirects to a short-lived Blob URL, so video seeking is served by Blob. */
  @Get('media/:name')
  @Redirect()
  async media(@Param('name') name: string) {
    if (!MEDIA_NAME.test(name)) throw new NotFoundException();
    return { url: await mediaUrl(name, 60 * 60 * 1000), statusCode: 302 };
  }
}
