import { Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiErrors, CurrentSession } from '../../../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { idParam } from '../../../../shared/http/schemas.js';
import { NoticeCenter } from '../../application/notice-center.js';
import { SendTestNotice } from '../../application/send-test-notice.js';
import { noticesResponse, type NoticesResponse } from './schemas.js';

@ApiTags('Avisos')
@Controller('notices')
export class NoticesController {
  constructor(
    @Inject(NoticeCenter) private readonly center: NoticeCenter,
    @Inject(SendTestNotice) private readonly testNotice: SendTestNotice,
  ) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: noticesResponse })
  @ApiErrors(401)
  list(@CurrentSession() { userId }: AuthenticatedSession): Promise<NoticesResponse> {
    return this.center.list(userId);
  }

  @Post('read-all')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(401)
  markAllRead(@CurrentSession() { userId }: AuthenticatedSession): Promise<void> {
    return this.center.markAllRead(userId);
  }

  @Post('test')
  @HttpCode(202)
  @ApiResponse({ status: 202 })
  @ApiErrors(401)
  sendTest(@CurrentSession() { userId }: AuthenticatedSession): Promise<void> {
    return this.testNotice.execute(userId);
  }

  @Post(':id/read')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 404)
  markRead(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.center.markRead(userId, id);
  }
}
