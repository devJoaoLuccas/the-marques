import { Logger } from '@nestjs/common';
import { Queue, type ConnectionOptions } from 'bullmq';

export const WORK_QUEUE = 'marques-work';
export type WorkKind = 'outbox' | 'reminder' | 'cleanup';
export interface WorkJob {
  id: string;
}

export function redisConnection(url: string): ConnectionOptions & { db: number } {
  const { hostname, port, username, password, pathname, protocol } = new URL(url);
  return {
    host: hostname,
    port: Number(port || 6379),
    db: Number(pathname.slice(1) || 0),
    ...(username ? { username: decodeURIComponent(username) } : {}),
    ...(password ? { password: decodeURIComponent(password) } : {}),
    ...(protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

/**
 * A fila só leva identificadores e só acelera a entrega. O que precisa ser feito está no
 * PostgreSQL, e o worker procura pendências de tempos em tempos.
 */
export class WorkQueue {
  private readonly logger = new Logger('Fila');
  private readonly queue: Queue<WorkJob>;
  private down = false;

  constructor(redisUrl: string) {
    this.queue = new Queue<WorkJob>(WORK_QUEUE, {
      connection: {
        ...redisConnection(redisUrl),
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
      },
      // O mesmo item não entra duas vezes enquanto espera, e sai da fila ao terminar.
      defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
    });
    this.queue.on('error', (error) => {
      if (!this.down) this.logger.warn(`Redis indisponível: ${error.message}`);
      this.down = true;
    });
  }

  /** Nunca falha quem chamou: sem Redis, o worker encontra o item na próxima procura. */
  async enqueue(kind: WorkKind, ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    try {
      await this.queue.addBulk(
        ids.map((id) => ({ name: kind, data: { id }, opts: { jobId: `${kind}-${id}` } })),
      );
      this.down = false;
    } catch (error) {
      if (!this.down) this.logger.warn(`Item não entrou na fila: ${(error as Error).message}`);
      this.down = true;
    }
  }

  async ping(): Promise<void> {
    await this.queue.getJobCounts('wait');
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}
