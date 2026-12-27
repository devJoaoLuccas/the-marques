import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AppRequest } from '../../../../shared/http/request.js';
import type { Visitor } from '../../application/ports.js';

export const CurrentVisitor = createParamDecorator(
  (_: unknown, context: ExecutionContext): Visitor => {
    const request = context.switchToHttp().getRequest<AppRequest>();
    return { ip: request.ip ?? 'desconhecido', userAgent: request.headers['user-agent'] };
  },
);
