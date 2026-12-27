import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Series, SeriesStore } from '../application/ports.js';
import type { Day } from '../domain/day.js';
import { openItems } from './sealed-items.js';

const at = (column: 'title_enc' | 'notes_enc' | 'items_enc', recordId: string) => ({
  table: 'task_series',
  column,
  recordId,
});

export class PrismaSeriesStore implements SeriesStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async create({ title, notes, items, rule, ...plain }: Omit<Series, 'id'>): Promise<string> {
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, plain.userId);
    await this.db.orm.public.TaskSeries.create({
      ...plain,
      id,
      titleEnc: cipher.encrypt(title, at('title_enc', id)),
      notesEnc: cipher.encrypt(notes, at('notes_enc', id)),
      itemsEnc: cipher.encrypt(JSON.stringify(items), at('items_enc', id)),
      frequency: rule.frequency,
      weekdays: rule.weekdays,
    });
    return id;
  }

  async findActive(id: string): Promise<Series | null> {
    const row = await this.db.orm.public.TaskSeries.where({ id, endedAt: null }).first();
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, row.userId);
    return {
      id,
      userId: row.userId,
      title: cipher.decrypt(row.titleEnc, at('title_enc', id)),
      notes: cipher.decrypt(row.notesEnc, at('notes_enc', id)),
      items: openItems(cipher, row.itemsEnc, at('items_enc', id)),
      projectId: row.projectId,
      categoryId: row.categoryId,
      rule: { frequency: row.frequency, weekdays: [...row.weekdays] },
      startsOn: row.startsOn,
      period: row.period,
      time: row.time,
      dueAfter: row.dueAfter,
      generatedUntil: row.generatedUntil,
    };
  }

  async behind(day: Day): Promise<{ id: string; userId: string }[]> {
    return this.db.orm.public.TaskSeries.where({ endedAt: null })
      .where((s) => s.generatedUntil.lt(day))
      .select('id', 'userId')
      .all();
  }

  async grownUntil(userId: string, id: string, day: Day): Promise<void> {
    await this.db.orm.public.TaskSeries.where({ id, userId }).updateAndCount({
      generatedUntil: day,
    });
  }

  async end(userId: string, id: string, now: Date): Promise<void> {
    await this.db.orm.public.TaskSeries.where({ id, userId, endedAt: null }).updateAndCount({
      endedAt: now,
    });
  }
}
