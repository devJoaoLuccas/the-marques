import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AppRequest } from '../http/request.js';
import { AppError, notFound } from './app-error.js';

function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;
  if (!(error instanceof HttpException)) return undefined;
  const status = error.getStatus();
  if (status === 404) return notFound();
  if (status < 500) {
    return new AppError('request_rejected', status, 'O pedido não pôde ser entendido.');
  }
  return undefined;
}

/** Todas as respostas de erro saem no mesmo formato, sem detalhes internos. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Erro');

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const { requestId } = http.getRequest<AppRequest>();
    let known = toAppError(error);
    if (!known) {
      const stack = error instanceof Error ? error.stack : String(error);
      this.logger.error({ requestId, message: 'Falha inesperada' }, stack);
      known = new AppError('internal_error', 500, 'Algo falhou do nosso lado. Tente de novo.');
    }
    if (known.details.retryAfterSeconds) {
      response.setHeader('Retry-After', String(known.details.retryAfterSeconds));
    }
    response.status(known.status).json({
      code: known.code,
      message: known.message,
      fields: known.details.fields ?? [],
      requestId,
    });
  }
}
