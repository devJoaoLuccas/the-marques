import {
  Global,
  Inject,
  Module,
  type DynamicModule,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { createDb, type Db } from '../prisma/db.js';
import { systemClock, type Clock } from './clock.js';
import type { Env } from './config/env.js';
import { KeyVault } from './crypto/key-vault.js';
import { MasterKeyring } from './crypto/master-keyring.js';
import { TransactionRunner } from './database/transaction-runner.js';
import { PersonEvents } from './events/person-events.js';
import { HealthController } from './health/health.controller.js';
import { SmtpMailer } from './mail/mailer.js';
import { WorkQueue } from './queue/work-queue.js';
import { CLOCK, DB, ENV, MAILER } from './tokens.js';

export interface SharedOptions {
  env: Env;
  clock?: Clock;
}

@Global()
@Module({ controllers: [HealthController] })
export class SharedModule implements OnApplicationShutdown {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(WorkQueue) private readonly queue: WorkQueue,
  ) {}

  static register({ env, clock = systemClock }: SharedOptions): DynamicModule {
    return {
      module: SharedModule,
      providers: [
        { provide: ENV, useValue: env },
        { provide: CLOCK, useValue: clock },
        PersonEvents,
        { provide: DB, useFactory: () => createDb(env.DATABASE_URL) },
        { provide: WorkQueue, useFactory: () => new WorkQueue(env.REDIS_URL) },
        { provide: MAILER, useFactory: () => new SmtpMailer(env.SMTP_URL, env.MAIL_FROM) },
        {
          provide: KeyVault,
          inject: [DB],
          useFactory: (db: Db) =>
            new KeyVault(new MasterKeyring(env.MASTER_KEY, env.MASTER_KEY_PREVIOUS), db),
        },
        {
          provide: TransactionRunner,
          inject: [DB, WorkQueue],
          useFactory: (db: Db, queue: WorkQueue) => new TransactionRunner(db, queue),
        },
      ],
      exports: [ENV, CLOCK, DB, WorkQueue, MAILER, KeyVault, TransactionRunner, PersonEvents],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
    await this.db.close();
  }
}
