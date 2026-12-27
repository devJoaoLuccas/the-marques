import { ConsoleLogger, RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import type { Env } from './shared/config/env.js';
import { requestLog } from './shared/http/request-log.middleware.js';
import type { SharedOptions } from './shared/shared.module.js';

export const createLogger = (env: Env) =>
  new ConsoleLogger({
    json: env.NODE_ENV === 'production',
    colors: env.NODE_ENV === 'development',
  });

/** A mesma montagem serve para produção, testes e geração do contrato. */
export async function createApp(options: SharedOptions): Promise<NestExpressApplication> {
  const { env } = options;
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(options), {
    logger: env.NODE_ENV === 'test' ? ['error'] : createLogger(env),
  });
  app.set(
    'trust proxy',
    env.TRUST_PROXY.split(',').map((item) => item.trim()),
  );
  app.set('etag', false);
  app.use(helmet({ strictTransportSecurity: false }));
  app.use(requestLog);
  app.use(
    (_: unknown, response: { setHeader(name: string, value: string): void }, next: () => void) => {
      // As respostas são de uma pessoa: nem o navegador nem um proxy devem guardá-las.
      response.setHeader('Cache-Control', 'no-store');
      next();
    },
  );
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '100kb' });
  app.setGlobalPrefix('api/v1', { exclude: [{ path: 'health', method: RequestMethod.GET }] });
  app.enableShutdownHooks();
  return app;
}
