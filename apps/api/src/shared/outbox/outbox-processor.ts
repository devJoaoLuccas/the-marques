import { Logger } from '@nestjs/common';
import type { Db } from '../../prisma/db.js';
import { after, type Clock } from '../clock.js';
import type { KeyVault } from '../crypto/key-vault.js';
import { LEASE, MAX_ATTEMPTS, retryDelay } from './outbox-policy.js';
import { outboxLocation, type OutboxPayloads, type OutboxType } from './outbox-writer.js';

export interface Delivery<T extends OutboxType> {
  outboxId: string;
  userId: string;
  payload: OutboxPayloads[T];
}
export type OutboxHandlers = {
  [T in OutboxType]: (delivery: Delivery<T>) => Promise<void>;
};

export class OutboxProcessor {
  private readonly logger = new Logger('Envios');

  constructor(
    private readonly db: Db,
    private readonly vault: KeyVault,
    private readonly clock: Clock,
    private readonly handlers: OutboxHandlers,
  ) {}

  async dueIds(limit = 500): Promise<string[]> {
    const rows = await this.db.orm.public.Outbox.where({ failedAt: null })
      .where((o) => o.availableAt.lte(this.clock.now()))
      .select('id')
      .orderBy((o) => o.availableAt.asc())
      .limit(limit)
      .all();
    return rows.map((row) => row.id);
  }

  async process(id: string): Promise<void> {
    const now = this.clock.now();
    // Reservar e contar a tentativa num só comando: dois workers nunca enviam juntos.
    const claimed = await this.db.orm.public.Outbox.where({ id, failedAt: null })
      .where((o) => o.availableAt.lte(now))
      .updateAll((o, { fns }) => ({
        attempts: fns.raw`${o.attempts} + 1`.returns('pg/int4@1'),
        availableAt: after(now, LEASE),
      }));
    const row = claimed[0];
    if (!row) return;

    try {
      const cipher = await this.vault.userCipher(this.db, row.userId);
      const payload: unknown = JSON.parse(cipher.decrypt(row.payloadEnc, outboxLocation(row.id)));
      const handler = this.handlers[row.type as OutboxType] as
        ((delivery: Delivery<OutboxType>) => Promise<void>) | undefined;
      if (!handler) throw new Error(`Tipo de envio desconhecido: ${row.type}`);
      await handler({
        outboxId: row.id,
        userId: row.userId,
        payload: payload as OutboxPayloads[OutboxType],
      });
      // O conteúdo enviado não fica guardado: ele pode levar um link de acesso.
      await this.db.orm.public.Outbox.where({ id: row.id }).deleteAll();
    } catch (error) {
      await this.reschedule(row, error);
    }
  }

  private async reschedule(row: { id: string; type: string; attempts: number }, error: unknown) {
    const gaveUp = row.attempts >= MAX_ATTEMPTS;
    const now = this.clock.now();
    await this.db.orm.public.Outbox.where({ id: row.id }).updateAll(
      gaveUp ? { failedAt: now } : { availableAt: after(now, retryDelay(row.attempts)) },
    );
    // Só o tipo do erro: a mensagem de um provedor pode repetir o endereço da pessoa.
    this.logger.warn({
      message: gaveUp ? 'Envio abandonado' : 'Envio falhou e será repetido',
      outboxId: row.id,
      type: row.type,
      attempts: row.attempts,
      reason: (error as { code?: string }).code ?? (error as Error).name,
    });
  }
}
