import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import type { Db } from '../prisma/db.js';
import { DispatchReminder } from '../modules/avisos/application/dispatch-reminder.js';
import { PurgeOldNotices } from '../modules/avisos/application/purge-old-notices.js';
import { PurgeExpired } from '../modules/contas/application/purge-expired.js';
import { MaintainTasks } from '../modules/tarefas/application/maintain-tasks.js';
import { SendDigest } from '../modules/tarefas/application/send-digest.js';
import { after, DAY, HOUR, SECOND, type Clock } from '../shared/clock.js';
import type { Env } from '../shared/config/env.js';
import { OutboxProcessor } from '../shared/outbox/outbox-processor.js';
import { redisConnection, WORK_QUEUE, type WorkJob } from '../shared/queue/work-queue.js';
import { CLOCK, DB, ENV } from '../shared/tokens.js';

const SCAN_INTERVAL = 15 * SECOND;
const KEEP_FAILED = 7 * DAY;

/**
 * Trabalha por dois caminhos. A fila entrega na hora. A procura no PostgreSQL, a cada 15
 * segundos, pega o que a fila perdeu ou o que venceu enquanto o Redis estava fora.
 */
@Injectable()
export class WorkRunner implements OnApplicationShutdown {
  private readonly logger = new Logger('Worker');
  private worker: Worker<WorkJob> | undefined;
  private schedule: Queue | undefined;
  private timer: NodeJS.Timeout | undefined;
  private scanning: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(OutboxProcessor) private readonly outbox: OutboxProcessor,
    @Inject(DispatchReminder) private readonly reminders: DispatchReminder,
    @Inject(PurgeExpired) private readonly expired: PurgeExpired,
    @Inject(PurgeOldNotices) private readonly oldNotices: PurgeOldNotices,
    @Inject(MaintainTasks) private readonly tasks: MaintainTasks,
    @Inject(SendDigest) private readonly digest: SendDigest,
  ) {}

  start(): void {
    this.worker = new Worker<WorkJob>(WORK_QUEUE, (job) => this.handle(job), {
      connection: { ...redisConnection(this.env.REDIS_URL), maxRetriesPerRequest: null },
      concurrency: 10,
    });
    this.worker.on('error', (error) => this.logger.warn(`Fila indisponível: ${error.message}`));
    this.schedule = new Queue(WORK_QUEUE, { connection: redisConnection(this.env.REDIS_URL) });
    this.schedule.on('error', () => undefined);
    this.schedule
      .upsertJobScheduler(
        'limpeza',
        { every: HOUR },
        {
          name: 'cleanup',
          data: { id: 'limpeza' },
          opts: { removeOnComplete: true, removeOnFail: true },
        },
      )
      .catch((error: unknown) => this.logger.warn(`Limpeza não agendada: ${String(error)}`));
    this.scanAgain(0);
  }

  /** Uma passada completa: primeiro o resumo e os lembretes, que geram envios, depois os envios. */
  async scan(): Promise<void> {
    for (const person of await this.digest.due()) {
      await this.guard('Resumo não processado', this.digest.execute(person));
    }
    for (const id of await this.reminders.dueIds()) {
      await this.guard('Lembrete não processado', this.reminders.execute(id));
    }
    for (const id of await this.outbox.dueIds()) await this.outbox.process(id);
  }

  async cleanup(): Promise<void> {
    const removed = {
      ...(await this.expired.execute()),
      ...(await this.oldNotices.execute()),
      ...(await this.tasks.execute()),
      failedOutbox: await this.db.orm.public.Outbox.where((o) =>
        o.failedAt.lt(after(this.clock.now(), -KEEP_FAILED)),
      ).deleteAndCount(),
    };
    this.logger.log({ message: 'Limpeza concluída', ...removed });
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.scanning;
    await this.worker?.close();
    await this.schedule?.close();
  }

  private async handle(job: Job<WorkJob>): Promise<void> {
    if (job.name === 'reminder') return this.reminders.execute(job.data.id);
    if (job.name === 'outbox') return this.outbox.process(job.data.id);
    if (job.name === 'cleanup') return this.cleanup();
  }

  private scanAgain(delay: number): void {
    this.timer = setTimeout(() => {
      this.scanning = this.guard('A procura falhou', this.scan()).finally(() => {
        if (!this.stopped) this.scanAgain(SCAN_INTERVAL);
      });
    }, delay);
  }

  private async guard(message: string, work: Promise<void>): Promise<void> {
    try {
      await work;
    } catch (error) {
      this.logger.error(message, (error as Error).stack);
    }
  }
}
