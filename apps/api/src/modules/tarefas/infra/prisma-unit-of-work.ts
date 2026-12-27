import type { Db, DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { TransactionRunner } from '../../../shared/database/transaction-runner.js';
import { ModuleReminders } from '../../avisos/avisos.public.js';
import { readPersonSettings } from '../../contas/contas.public.js';
import type { TarefasStores, TarefasUnitOfWork } from '../application/ports.js';
import { PrismaCategoryStore } from './prisma-category.store.js';
import { PrismaProjectStore } from './prisma-project.store.js';
import { PrismaSeriesStore } from './prisma-series.store.js';
import { PrismaTaskStore } from './prisma-task.store.js';

export class PrismaTarefasUnitOfWork implements TarefasUnitOfWork {
  readonly stores: Omit<TarefasStores, 'reminders'>;

  constructor(
    db: Db,
    private readonly runner: TransactionRunner,
    private readonly vault: KeyVault,
  ) {
    this.stores = this.readers(db);
  }

  transaction<T>(userId: string, work: (stores: TarefasStores) => Promise<T>): Promise<T> {
    return this.runner.run((session) => this.within(session, userId, work));
  }

  /** Entra em uma transação já aberta por outro módulo. */
  async within<T>(
    session: DbSession,
    userId: string,
    work: (stores: TarefasStores) => Promise<T>,
  ): Promise<T> {
    // Dois aparelhos mudando ao mesmo tempo montariam o mesmo aviso agrupado a partir de listas
    // diferentes. Aqui um espera o outro.
    await session.query(
      session.raw.sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${userId}, 2))`
        .returnsRow({ locked: 'pg/int4@1' })
        .build(),
    );
    return work({
      ...this.readers(session),
      reminders: new ModuleReminders(session, this.vault, 'tarefas'),
    });
  }

  deleteTrashedBefore(date: Date): Promise<number> {
    return this.stores.tasks.deleteTrashedBefore(date);
  }

  private readers(session: DbSession): Omit<TarefasStores, 'reminders'> {
    return {
      tasks: new PrismaTaskStore(session, this.vault),
      series: new PrismaSeriesStore(session, this.vault),
      projects: new PrismaProjectStore(session, this.vault),
      categories: new PrismaCategoryStore(session, this.vault),
      person: async (userId) => {
        const { timezone, modules, ...periods } = await readPersonSettings(session, userId);
        const usesTasks = modules.length === 0 || modules.includes('tarefas');
        return { timezone, periods, usesTasks };
      },
    };
  }
}
