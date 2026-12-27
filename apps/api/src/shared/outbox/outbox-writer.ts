import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../prisma/db.js';
import type { FieldCipher } from '../crypto/field-cipher.js';
import type { MailMessage } from '../mail/mailer.js';

export interface OutboxPayloads {
  email: MailMessage;
  push: { notificationId: string; subscriptionId: string };
}
export type OutboxType = keyof OutboxPayloads;

export const outboxLocation = (recordId: string) => ({
  table: 'outbox',
  column: 'payload_enc',
  recordId,
});

/** Grava o que precisa ser enviado na mesma transação do dado: ou os dois, ou nenhum. */
export class OutboxWriter {
  readonly writtenIds: string[] = [];

  constructor(private readonly db: DbSession) {}

  async add<T extends OutboxType>(
    message: { userId: string; type: T; payload: OutboxPayloads[T]; availableAt: Date },
    cipher: FieldCipher,
  ): Promise<void> {
    const id = randomUUID();
    await this.db.orm.public.Outbox.create({
      id,
      userId: message.userId,
      type: message.type,
      payloadEnc: cipher.encrypt(JSON.stringify(message.payload), outboxLocation(id)),
      availableAt: message.availableAt,
    });
    this.writtenIds.push(id);
  }
}
