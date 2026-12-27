import {
  applyDecorators,
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { z } from 'zod';
import { unauthenticated } from '../errors/app-error.js';
import type { AppRequest, AuthenticatedSession } from './request.js';

export const PUBLIC_ROUTE = 'marques:public';

/** Toda rota exige sessão, a menos que seja marcada como pública de propósito. */
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

/** A conta vem sempre da sessão, nunca do que o app envia. */
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthenticatedSession => {
    const { auth } = context.switchToHttp().getRequest<AppRequest>();
    if (!auth) throw unauthenticated();
    return auth;
  },
);

export const errorSchema = z
  .object({
    code: z.string(),
    message: z.string(),
    fields: z.array(z.object({ field: z.string(), message: z.string() })),
    requestId: z.string(),
  })
  .meta({ id: 'ErrorResponse' });

export const ApiErrors = (...statuses: number[]) =>
  applyDecorators(
    ...statuses.map((status) => ApiResponse({ status, standardSchema: errorSchema })),
  );
