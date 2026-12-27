import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { unauthenticated } from '../../../../shared/errors/app-error.js';
import { PUBLIC_ROUTE } from '../../../../shared/http/decorators.js';
import type { AppRequest } from '../../../../shared/http/request.js';
import { AuthenticateSession } from '../../application/sessions.js';
import { SessionCookie } from './cookies.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthenticateSession) private readonly authenticate: AuthenticateSession,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    const request = context.switchToHttp().getRequest<AppRequest>();
    const token = this.cookie.read(request);
    const session = token ? await this.authenticate.execute(token) : null;
    if (!session) throw unauthenticated();
    request.auth = session;
    return true;
  }
}
