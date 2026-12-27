import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import type { Db } from '../../prisma/db.js';
import type { Env } from '../config/env.js';
import { Public } from '../http/decorators.js';
import { WorkQueue } from '../queue/work-queue.js';
import { DB, ENV } from '../tokens.js';

const answersIn = async (milliseconds: number, check: Promise<unknown>) => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), milliseconds);
  });
  const answered = check.then(
    () => true,
    () => false,
  );
  return Promise.race([answered, timeout]).finally(() => clearTimeout(timer));
};

/** Sem banco não há serviço (503). Sem Redis o app segue, só com avisos atrasados. */
@ApiExcludeController()
@Controller('health')
export class HealthController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(WorkQueue) private readonly queue: WorkQueue,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Get()
  async check(@Res({ passthrough: true }) response: Response) {
    const [database, redis] = await Promise.all([
      answersIn(2_000, this.db.orm.public.LookupKey.select('id').first()),
      answersIn(2_000, this.queue.ping()),
    ]);
    if (!database) response.status(503);
    return {
      status: !database ? 'down' : redis ? 'ok' : 'degraded',
      version: this.env.APP_VERSION,
      checks: { database, redis },
    };
  }
}
