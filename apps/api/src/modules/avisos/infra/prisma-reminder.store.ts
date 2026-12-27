import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Reminder, ReminderStore } from '../application/ports.js';

export const reminderAt = (column: 'title_enc' | 'body_enc', recordId: string) => ({
  table: 'reminder',
  column,
  recordId,
});

export class PrismaReminderStore implements ReminderStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async create(
    userId: string,
    uniqueKey: string,
    content: Omit<Reminder, 'userId'>,
  ): Promise<string> {
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.Reminder.create({
      id,
      userId,
      uniqueKey,
      titleEnc: cipher.encrypt(content.title, reminderAt('title_enc', id)),
      bodyEnc: cipher.encrypt(content.body, reminderAt('body_enc', id)),
      dueAt: content.dueAt,
    });
    return id;
  }

  async dueIds(now: Date, limit: number): Promise<string[]> {
    const rows = await this.db.orm.public.Reminder.where({ status: 'pending' })
      .where((r) => r.dueAt.lte(now))
      .select('id')
      .orderBy((r) => r.dueAt.asc())
      .limit(limit)
      .all();
    return rows.map((row) => row.id);
  }

  async claim(id: string, now: Date): Promise<Reminder | null> {
    const [row] = await this.db.orm.public.Reminder.where({ id, status: 'pending' })
      .where((r) => r.dueAt.lte(now))
      .updateAll({ status: 'sent' });
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, row.userId);
    return {
      userId: row.userId,
      title: cipher.decrypt(row.titleEnc, reminderAt('title_enc', id)),
      body: cipher.decrypt(row.bodyEnc, reminderAt('body_enc', id)),
      dueAt: row.dueAt,
    };
  }

  async deleteSentBefore(date: Date): Promise<number> {
    return this.db.orm.public.Reminder.where({ status: 'sent' })
      .where((r) => r.dueAt.lt(date))
      .deleteAndCount();
  }
}
