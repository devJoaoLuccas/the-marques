import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import type { AppRequest } from './request.js';

const logger = new Logger('HTTP');

/** Registra método, rota e tempo. Corpo, consulta, cookie e IP ficam de fora (LGPD). */
export function requestLog(request: Request, response: Response, next: NextFunction): void {
  const requestId = randomUUID();
  const startedAt = performance.now();
  (request as AppRequest).requestId = requestId;
  response.setHeader('X-Request-Id', requestId);
  response.on('finish', () => {
    const route = (request.route as { path?: string } | undefined)?.path;
    if (route === '/health') return;
    logger.log({
      requestId,
      method: request.method,
      route: route ?? 'sem rota',
      status: response.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
    });
  });
  next();
}
