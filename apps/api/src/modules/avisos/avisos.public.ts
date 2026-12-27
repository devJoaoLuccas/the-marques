import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../prisma/db.js';
import type { KeyVault } from '../../shared/crypto/key-vault.js';
import { reminderAt } from './infra/prisma-reminder.store.js';

export interface PlannedReminder {
  key: string;
  title: string;
  body: string;
  dueAt: Date;
}

/**
 * Por aqui os outros módulos agendam lembretes, na mesma transação do dado que os causou.
 * Cada módulo só enxerga as chaves que começam com o seu nome.
 */
export class ModuleReminders {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
    private readonly module: string,
  ) {}

  /** Troca os lembretes pendentes dessas chaves. O que já foi enviado não é enviado de novo. */
  async replace(userId: string, keys: string[], reminders: PlannedReminder[]): Promise<void> {
    if (keys.length === 0) return;
    const uniqueKeys = keys.map((key) => this.uniqueKey(key));
    const mine = this.db.orm.public.Reminder.where({ userId }).where((r) =>
      r.uniqueKey.in(uniqueKeys),
    );
    await mine.where({ status: 'pending' }).deleteAndCount();
    const sent = new Set((await mine.select('uniqueKey').all()).map((row) => row.uniqueKey));
    const missing = reminders.filter(({ key }) => !sent.has(this.uniqueKey(key)));
    if (missing.length === 0) return;
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.Reminder.createAll(
      missing.map(({ key, title, body, dueAt }) => {
        const id = randomUUID();
        return {
          id,
          userId,
          uniqueKey: this.uniqueKey(key),
          titleEnc: cipher.encrypt(title, reminderAt('title_enc', id)),
          bodyEnc: cipher.encrypt(body, reminderAt('body_enc', id)),
          dueAt,
        };
      }),
    );
  }

  /** Cancela tudo o que o módulo agendou e ainda não saiu. */
  async clear(userId: string): Promise<void> {
    await this.db.orm.public.Reminder.where({ userId, status: 'pending' })
      .where((r) => r.uniqueKey.like(`${this.module}:%`))
      .deleteAndCount();
  }

  private uniqueKey(key: string) {
    return `${this.module}:${key}`;
  }
}
