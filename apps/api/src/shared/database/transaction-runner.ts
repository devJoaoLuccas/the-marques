import type { Db, DbSession } from '../../prisma/db.js';
import { OutboxWriter } from '../outbox/outbox-writer.js';
import type { WorkQueue } from '../queue/work-queue.js';

/** Abre a transação e, só depois do commit, avisa o worker do que há para enviar. */
export class TransactionRunner {
  constructor(
    private readonly db: Db,
    private readonly queue: WorkQueue,
  ) {}

  async run<T>(work: (session: DbSession, outbox: OutboxWriter) => Promise<T>): Promise<T> {
    let written: readonly string[] = [];
    const result = await this.db.transaction(async (tx) => {
      const outbox = new OutboxWriter(tx);
      const value = await work(tx, outbox);
      written = outbox.writtenIds;
      return value;
    });
    void this.queue.enqueue('outbox', written);
    return result;
  }
}
