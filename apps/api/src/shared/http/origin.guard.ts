import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { AppError } from '../errors/app-error.js';
import type { AppRequest } from './request.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Outro site não consegue disparar uma alteração usando o cookie da pessoa. */
export class OriginGuard implements CanActivate {
  constructor(private readonly appOrigin: string) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AppRequest>();
    if (SAFE_METHODS.has(request.method) || request.headers.origin === this.appOrigin) return true;
    throw new AppError('forbidden_origin', 403, 'Este pedido não veio do The Marques.');
  }
}
