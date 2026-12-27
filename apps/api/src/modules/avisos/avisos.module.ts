import { Module, type Provider } from '@nestjs/common';
import type { Db } from '../../prisma/db.js';
import type { Env } from '../../shared/config/env.js';
import { KeyVault } from '../../shared/crypto/key-vault.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { WorkQueue } from '../../shared/queue/work-queue.js';
import { CLOCK, DB, ENV, provideUseCase } from '../../shared/tokens.js';
import { DeliverPush } from './application/deliver-push.js';
import { Devices } from './application/devices.js';
import { DispatchReminder } from './application/dispatch-reminder.js';
import { NoticeCenter } from './application/notice-center.js';
import type { ReminderSignal } from './application/ports.js';
import { PurgeOldNotices } from './application/purge-old-notices.js';
import { SendTestNotice } from './application/send-test-notice.js';
import { DevicesController } from './infra/http/devices.controller.js';
import { NoticesController } from './infra/http/notices.controller.js';
import { PrismaAvisosUnitOfWork } from './infra/prisma-unit-of-work.js';
import { WebPushSender } from './infra/web-push-sender.js';

const SIGNAL = Symbol('SIGNAL');
const unitOfWork = PrismaAvisosUnitOfWork;
const clock = CLOCK;

const unitOfWorkProvider: Provider = {
  provide: PrismaAvisosUnitOfWork,
  inject: [DB, TransactionRunner, KeyVault],
  useFactory: (db: Db, runner: TransactionRunner, vault: KeyVault) =>
    new PrismaAvisosUnitOfWork(db, runner, vault),
};

@Module({
  controllers: [NoticesController, DevicesController],
  providers: [
    unitOfWorkProvider,
    {
      provide: SIGNAL,
      inject: [WorkQueue],
      useFactory: (queue: WorkQueue): ReminderSignal => ({
        due: (id) => queue.enqueue('reminder', [id]),
      }),
    },
    provideUseCase(NoticeCenter, { unitOfWork, clock }),
    provideUseCase(Devices, { unitOfWork, clock, env: ENV }),
    provideUseCase(SendTestNotice, { unitOfWork, clock, signal: SIGNAL }),
  ],
})
export class AvisosModule {}

/** Parte que roda no worker: não expõe rotas. */
@Module({
  providers: [
    unitOfWorkProvider,
    {
      provide: WebPushSender,
      inject: [ENV],
      useFactory: (env: Env) => new WebPushSender(env),
    },
    provideUseCase(DispatchReminder, { unitOfWork, clock }),
    provideUseCase(DeliverPush, { unitOfWork, sender: WebPushSender }),
    provideUseCase(PurgeOldNotices, { unitOfWork, clock }),
  ],
  exports: [DispatchReminder, DeliverPush, PurgeOldNotices],
})
export class AvisosWorkerModule {}
