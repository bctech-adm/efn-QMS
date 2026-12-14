import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { z } from 'zod';
import { MinRole, type AuthedRequest } from '../auth/auth.guard.js';
import { QueueService } from './queue.service.js';

const callSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(20),
  mode: z.enum(['sequential', 'by_pax', 'batch']).default('sequential'),
  tableLabel: z.string().trim().max(30).optional(),
});
const suggestSchema = z.object({
  type: z.enum(['dine_in', 'take_away']),
  mode: z.enum(['sequential', 'by_pax', 'batch']).default('sequential'),
  size: z.coerce.number().int().min(1).max(100).optional(),
});
const actionSchema = z.enum(['recall', 'done', 'missed', 'reenter', 'cancel']);

@Controller('staff')
@MinRole('staff')
export class StaffController {
  constructor(private readonly queue: QueueService) {}

  @Get('board')
  board(@Req() req: AuthedRequest) {
    return this.queue.board(req.user.storeId);
  }

  @Get('suggest')
  async suggest(
    @Req() req: AuthedRequest,
    @Query({ schema: suggestSchema }) q: z.infer<typeof suggestSchema>,
  ) {
    return {
      ids: await this.queue.suggestFor(
        req.user.storeId,
        q.type,
        q.mode,
        q.size,
      ),
    };
  }

  @Post('call')
  @HttpCode(200)
  call(
    @Req() req: AuthedRequest,
    @Body({ schema: callSchema }) body: z.infer<typeof callSchema>,
  ) {
    return this.queue.call(req.user.storeId, body.ids, req.user.id, {
      mode: body.mode,
      tableLabel: body.tableLabel || undefined,
    });
  }

  @Post('tickets/:id/print')
  @HttpCode(200)
  print(@Req() req: AuthedRequest, @Param('id', ParseIntPipe) id: number) {
    return this.queue.staffPrint(req.user.storeId, id, req.user.id);
  }

  @Post('tickets/:id/:action')
  @HttpCode(200)
  act(
    @Req() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Param('action', { schema: actionSchema })
    action: z.infer<typeof actionSchema>,
  ) {
    return this.queue.act(req.user.storeId, id, action, req.user.id);
  }
}
