import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Day } from '../domain/day.js';
import type {
  Category,
  CategoryChange,
  CategoryStore,
  CategoryUse,
  NewCategory,
} from '../application/ports.js';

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
      .map(({ id, parentId, icon, active, nameEnc }) => ({
        id,
        parentId,
        icon,
        active,
        name: cipher.decrypt(nameEnc, nameAt(id)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async find(userId: string, id: string): Promise<Category | null> {
    const row = await this.db.orm.public.TaskCategory.where({ id, userId }).first();
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, userId);
    const { parentId, icon, active, nameEnc } = row;
    return { id, parentId, icon, active, name: cipher.decrypt(nameEnc, nameAt(id)) };
  }

  async create(userId: string, { name, parentId, icon }: NewCategory, now: Date): Promise<string> {
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.TaskCategory.create({
      id,
      userId,
      parentId,
      icon,
      nameEnc: cipher.encrypt(name, nameAt(id)),
      createdAt: now,
    });
    return id;
  }

  async edit(userId: string, id: string, { name, icon }: CategoryChange): Promise<void> {
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.TaskCategory.where({ id, userId }).updateAll({
      nameEnc: cipher.encrypt(name, nameAt(id)),
      ...(icon === undefined ? {} : { icon }),
    });
  }

  async setActive(userId: string, id: string, active: boolean): Promise<void> {
    await this.db.orm.public.TaskCategory.where({ id, userId }).updateAll({ active });
  }

  async uses(userId: string, today: Day): Promise<Map<string, CategoryUse>> {
    const rows = await this.db.orm.public.Task.where({ userId, deletedAt: null })
      .where((t) => t.categoryId.isNotNull())
      .select('categoryId', 'seriesId', 'plannedDate', 'completedAt')
      .all();
    const uses = new Map<string, CategoryUse>();
    for (const { categoryId, seriesId, plannedDate, completedAt } of rows) {
      if (!categoryId) continue;
      const use = uses.get(categoryId) ?? { open: 0, done: 0, linked: 0 };
      const upcoming = seriesId !== null && plannedDate !== null && plannedDate > today;
      uses.set(categoryId, {
        open: use.open + (completedAt || upcoming ? 0 : 1),
        done: use.done + (completedAt ? 1 : 0),
        linked: use.linked + 1,
      });
    }
    return uses;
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
