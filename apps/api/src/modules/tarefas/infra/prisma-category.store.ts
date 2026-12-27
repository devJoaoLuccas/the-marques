import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Category, CategoryStore } from '../application/ports.js';

const nameAt = (recordId: string) => ({ table: 'task_category', column: 'name_enc', recordId });

export class PrismaCategoryStore implements CategoryStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async list(userId: string): Promise<Category[]> {
    const cipher = await this.vault.userCipher(this.db, userId);
    const rows = await this.db.orm.public.TaskCategory.where({ userId }).all();
    return rows
      .map(({ id, parentId, nameEnc }) => ({
        id,
        parentId,
        name: cipher.decrypt(nameEnc, nameAt(id)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async find(userId: string, id: string): Promise<Category | null> {
    const row = await this.db.orm.public.TaskCategory.where({ id, userId }).first();
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, userId);
    return { id, parentId: row.parentId, name: cipher.decrypt(row.nameEnc, nameAt(id)) };
  }

  async create(
    userId: string,
    { name, parentId }: Omit<Category, 'id'>,
    now: Date,
  ): Promise<string> {
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.TaskCategory.create({
      id,
      userId,
      parentId,
      nameEnc: cipher.encrypt(name, nameAt(id)),
      createdAt: now,
    });
    return id;
  }

  async rename(userId: string, id: string, name: string): Promise<void> {
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.TaskCategory.where({ id, userId }).updateAll({
      nameEnc: cipher.encrypt(name, nameAt(id)),
    });
  }

  async remove(userId: string, { id, parentId }: Category): Promise<void> {
    const { Task, TaskCategory, TaskSeries } = this.db.orm.public;
    const inside = await TaskCategory.where({ userId, parentId: id }).select('id').all();
    const ids = [id, ...inside.map((sub) => sub.id)];
    const change = { categoryId: parentId };
    await Task.where({ userId })
      .where((t) => t.categoryId.in(ids))
      .updateAndCount(change);
    await TaskSeries.where({ userId })
      .where((s) => s.categoryId.in(ids))
      .updateAndCount(change);
    await TaskCategory.where({ userId, parentId: id }).deleteAndCount();
    await TaskCategory.where({ id, userId }).deleteAndCount();
  }
}
