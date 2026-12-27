import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Project, ProjectStore } from '../application/ports.js';
import type { Day } from '../domain/day.js';
import type { TaskCount } from '../domain/progress.js';

const nameAt = (recordId: string) => ({ table: 'project', column: 'name_enc', recordId });

export class PrismaProjectStore implements ProjectStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async list(userId: string): Promise<Project[]> {
    const cipher = await this.vault.userCipher(this.db, userId);
    const rows = await this.db.orm.public.Project.where({ userId }).all();
    return rows
      .map(({ id, nameEnc }) => ({ id, name: cipher.decrypt(nameEnc, nameAt(id)) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async find(userId: string, id: string): Promise<Project | null> {
    const row = await this.db.orm.public.Project.where({ id, userId }).first();
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, userId);
    return { id, name: cipher.decrypt(row.nameEnc, nameAt(id)) };
  }

  async counts(userId: string, today: Day): Promise<Map<string, TaskCount>> {
    const rows = await this.db.orm.public.Task.where({ userId, deletedAt: null })
      .where((t) => t.projectId.isNotNull())
      .select('projectId', 'seriesId', 'plannedDate', 'completedAt')
      .all();
    const counts = new Map<string, TaskCount>();
    for (const { projectId, seriesId, plannedDate, completedAt } of rows) {
      const upcoming = seriesId !== null && plannedDate !== null && plannedDate > today;
      if (!projectId || (upcoming && !completedAt)) continue;
      const { done, total } = counts.get(projectId) ?? { done: 0, total: 0 };
      counts.set(projectId, { done: done + (completedAt ? 1 : 0), total: total + 1 });
    }
    return counts;
  }

  async create(userId: string, name: string, now: Date): Promise<string> {
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.Project.create({
      id,
      userId,
      nameEnc: cipher.encrypt(name, nameAt(id)),
      createdAt: now,
    });
    return id;
  }

  async rename(userId: string, id: string, name: string): Promise<void> {
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.Project.where({ id, userId }).updateAll({
      nameEnc: cipher.encrypt(name, nameAt(id)),
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const linked = { userId, projectId: id };
    await this.db.orm.public.Task.where(linked).updateAndCount({ projectId: null });
    await this.db.orm.public.TaskSeries.where(linked).updateAndCount({ projectId: null });
    await this.db.orm.public.Project.where({ id, userId }).deleteAndCount();
  }
}
