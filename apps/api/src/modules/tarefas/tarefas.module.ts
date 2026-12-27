import { Inject, Module, type OnModuleInit, type Provider } from '@nestjs/common';
import type { Db } from '../../prisma/db.js';
import type { Clock } from '../../shared/clock.js';
import type { Env } from '../../shared/config/env.js';
import { KeyVault } from '../../shared/crypto/key-vault.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { PersonEvents } from '../../shared/events/person-events.js';
import { CLOCK, DB, ENV, provideUseCase } from '../../shared/tokens.js';
import { Categories } from './application/categories.js';
import { ChangeTasks } from './application/change-tasks.js';
import { ExportChecklist } from './application/export-checklist.js';
import { rebuildLateNotices } from './application/late-notices.js';
import { MaintainTasks } from './application/maintain-tasks.js';
import { Projects } from './application/projects.js';
import { ReadTasks } from './application/read-tasks.js';
import { SendDigest } from './application/send-digest.js';
import { checklistPdf } from './infra/checklist-pdf.js';
import { CategoriesController } from './infra/http/categories.controller.js';
import { ProjectsController } from './infra/http/projects.controller.js';
import { TasksController } from './infra/http/tasks.controller.js';
import { PrismaDigestUnitOfWork } from './infra/prisma-digest.js';
import { PrismaTarefasUnitOfWork } from './infra/prisma-unit-of-work.js';

const unitOfWork = PrismaTarefasUnitOfWork;
const clock = CLOCK;

const unitOfWorkProvider: Provider = {
  provide: PrismaTarefasUnitOfWork,
  inject: [DB, TransactionRunner, KeyVault],
  useFactory: (db: Db, runner: TransactionRunner, vault: KeyVault) =>
    new PrismaTarefasUnitOfWork(db, runner, vault),
};

@Module({
  controllers: [TasksController, ProjectsController, CategoriesController],
  providers: [
    unitOfWorkProvider,
    provideUseCase(ReadTasks, { unitOfWork, clock }),
    provideUseCase(ChangeTasks, { unitOfWork, clock }),
    {
      provide: ExportChecklist,
      inject: [PrismaTarefasUnitOfWork],
      useFactory: (stores: PrismaTarefasUnitOfWork) =>
        new ExportChecklist({ unitOfWork: stores, printer: { print: checklistPdf } }),
    },
    provideUseCase(Projects, { unitOfWork, clock }),
    provideUseCase(Categories, { unitOfWork, clock }),
  ],
  exports: [ReadTasks],
})
export class TarefasModule implements OnModuleInit {
  constructor(
    @Inject(PersonEvents) private readonly events: PersonEvents,
    @Inject(PrismaTarefasUnitOfWork) private readonly unitOfWork: PrismaTarefasUnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.events.onSettingsChanged((session, userId) =>
      this.unitOfWork.within(session, userId, async (stores) =>
        rebuildLateNotices(stores, userId, await stores.person(userId), this.clock.now()),
      ),
    );
  }
}

/** Parte que roda no worker: não expõe rotas. */
@Module({
  providers: [
    unitOfWorkProvider,
    provideUseCase(MaintainTasks, { unitOfWork, clock }),
    {
      provide: SendDigest,
      inject: [DB, TransactionRunner, KeyVault, CLOCK, ENV],
      useFactory: (db: Db, runner: TransactionRunner, vault: KeyVault, time: Clock, env: Env) =>
        new SendDigest({
          unitOfWork: new PrismaDigestUnitOfWork(db, runner, vault),
          clock: time,
          appUrl: env.APP_URL,
        }),
    },
  ],
  exports: [MaintainTasks, SendDigest],
})
export class TarefasWorkerModule {}
