import { Module, type DynamicModule } from '@nestjs/common';
import type { Db } from '../prisma/db.js';
import { DeliverPush } from '../modules/avisos/application/deliver-push.js';
import { AvisosWorkerModule } from '../modules/avisos/avisos.module.js';
import { ContasMaintenanceModule } from '../modules/contas/contas.module.js';
import { TarefasWorkerModule } from '../modules/tarefas/tarefas.module.js';
import type { Clock } from '../shared/clock.js';
import { KeyVault } from '../shared/crypto/key-vault.js';
import type { Mailer } from '../shared/mail/mailer.js';
import { OutboxProcessor } from '../shared/outbox/outbox-processor.js';
import { SharedModule, type SharedOptions } from '../shared/shared.module.js';
import { CLOCK, DB, MAILER } from '../shared/tokens.js';
import { WorkRunner } from './work-runner.js';

@Module({})
export class WorkerModule {
  static register(options: SharedOptions): DynamicModule {
    return {
      module: WorkerModule,
      imports: [
        SharedModule.register(options),
        ContasMaintenanceModule,
        AvisosWorkerModule,
        TarefasWorkerModule,
      ],
      providers: [
        WorkRunner,
        {
          provide: OutboxProcessor,
          inject: [DB, KeyVault, CLOCK, MAILER, DeliverPush],
          useFactory: (
            db: Db,
            vault: KeyVault,
            clock: Clock,
            mailer: Mailer,
            deliverPush: DeliverPush,
          ) =>
            new OutboxProcessor(db, vault, clock, {
              email: ({ payload, outboxId }) => mailer.send(payload, outboxId),
              push: ({ payload, userId }) => deliverPush.execute({ ...payload, userId }),
            }),
        },
      ],
    };
  }
}
