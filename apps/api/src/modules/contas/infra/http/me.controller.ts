import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiErrors, CurrentSession } from '../../../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { idParam } from '../../../../shared/http/schemas.js';
import { Profile } from '../../application/profile.js';
import { ManageSessions } from '../../application/sessions.js';
import {
  profileResponse,
  sessionsResponse,
  updateProfileBody,
  type ProfileResponse,
  type SessionsResponse,
  type UpdateProfileBody,
} from './schemas.js';

@ApiTags('Contas')
@Controller('me')
export class MeController {
  constructor(
    @Inject(Profile) private readonly profile: Profile,
    @Inject(ManageSessions) private readonly sessions: ManageSessions,
  ) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: profileResponse })
  @ApiErrors(401)
  get(@CurrentSession() { userId }: AuthenticatedSession): Promise<ProfileResponse> {
    return this.profile.get(userId);
  }

  @Patch()
  @ApiResponse({ status: 200, standardSchema: profileResponse })
  @ApiErrors(400, 401)
  update(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Body({ schema: updateProfileBody }) body: UpdateProfileBody,
  ): Promise<ProfileResponse> {
    return this.profile.update(userId, body);
  }

  @Get('sessions')
  @ApiResponse({ status: 200, standardSchema: sessionsResponse })
  @ApiErrors(401)
  async listSessions(@CurrentSession() auth: AuthenticatedSession): Promise<SessionsResponse> {
    const found = await this.sessions.list(auth.userId);
    return found.map((session) => ({ ...session, current: session.id === auth.sessionId }));
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 404)
  revokeSession(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.sessions.revoke(userId, id);
  }

  @Post('sessions/revoke-others')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(401)
  revokeOthers(@CurrentSession() { userId, sessionId }: AuthenticatedSession): Promise<void> {
    return this.sessions.revokeOthers(userId, sessionId);
  }
}
