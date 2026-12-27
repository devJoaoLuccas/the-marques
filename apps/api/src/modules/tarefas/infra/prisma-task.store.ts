import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { FieldCipher } from '../../../shared/crypto/field-cipher.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type {
  CategoryDeadline,
  NewTask,
  Occurrence,
  Task,
  TaskChanges,
  TaskStore,
} from '../application/ports.js';
import type { Day } from '../domain/day.js';
import type { Period } from '../domain/period.js';
import type { RepeatRule } from '../domain/repeat.js';
import { openItems } from './sealed-items.js';

const at = (column: 'title_enc' | 'notes_enc' | 'items_enc', recordId: string) => ({
  table: 'task',
  column,
  recordId,
});

interface Row {
  id: string;
  projectId: string | null;
  categoryId: string | null;
  seriesId: string | null;
  occurrenceDate: string | null;
  titleEnc: string;
  notesEnc: string;
  itemsEnc: string | null;
  plannedDate: string | null;
  period: Period | null;
  time: string | null;
  dueDate: string | null;
  completedAt: Date | null;
  version: number;
  createdAt: Date;
  deletedAt: Date | null;
}

/** Com horário primeiro, na ordem do relógio. As outras, na ordem em que foram criadas. */
const inOrder = (a: Row, b: Row) =>
  (a.plannedDate ?? '').localeCompare(b.plannedDate ?? '') ||
  (a.time ?? '99').localeCompare(b.time ?? '99') ||
  a.createdAt.getTime() - b.createdAt.getTime() ||
  a.id.localeCompare(b.id);

/** O horário define o período: guardar os dois deixaria a tarefa no lugar errado se eles mudassem. */
const planColumns = ({ date, period, time }: NewTask['plan']) => ({
  plannedDate: date,
  period: time === null ? period : null,
  time,
});

const occurrenceColumns = (occurrence: Occurrence | null) => ({
  seriesId: occurrence?.seriesId ?? null,
  occurrenceDate: occurrence?.date ?? null,
});

export class PrismaTaskStore implements TaskStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async find(userId: string, id: string): Promise<Task | null> {
    const row = await this.db.orm.public.Task.where({ id, userId }).first();
    const [task] = await this.toTasks(userId, row ? [row] : []);
    return task ?? null;
  }

  async between(userId: string, from: Day, to: Day): Promise<Task[]> {
    return this.toTasks(userId, await this.plannedBetween(userId, from, to).all());
  }

  async inCalendar(userId: string, from: Day, to: Day): Promise<Task[]> {
    const [planned, due] = await Promise.all([
      this.plannedBetween(userId, from, to).all(),
      this.openWithDueDate(userId, from, to).all(),
    ]);
    const rows = new Map([...planned, ...due].map((row) => [row.id, row]));
    return this.toTasks(userId, [...rows.values()]);
  }

  async dueBetween(userId: string, from: Day, to: Day): Promise<Task[]> {
    const tasks = await this.toTasks(userId, await this.openWithDueDate(userId, from, to).all());
    return tasks.sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  }

  async withoutDate(userId: string): Promise<Task[]> {
    return this.toTasks(userId, await this.live(userId).where({ plannedDate: null }).all());
  }

  async pending(userId: string, today: Day): Promise<Task[]> {
    const [before, due] = await Promise.all([
      this.open(userId)
        .where((t) => t.plannedDate.lt(today))
        .all(),
      this.open(userId)
        .where((t) => t.dueDate.lte(today))
        .all(),
    ]);
    const rows = new Map([...before, ...due].map((row) => [row.id, row]));
    return this.toTasks(
      userId,
      [...rows.values()].filter(({ plannedDate }) => plannedDate !== today),
    );
  }

  async ofProject(userId: string, projectId: string): Promise<Task[]> {
    return this.toTasks(userId, await this.live(userId).where({ projectId }).all());
  }

  async trashed(userId: string): Promise<Task[]> {
    const tasks = await this.toTasks(
      userId,
      await this.db.orm.public.Task.where({ userId })
        .where((t) => t.deletedAt.isNotNull())
        .all(),
    );
    return tasks.sort((a, b) => (b.deletedAt?.getTime() ?? 0) - (a.deletedAt?.getTime() ?? 0));
  }

  async openDueOn(userId: string, deadlines: Day[]): Promise<Task[]> {
    if (deadlines.length === 0) return [];
    const [chosen, planned] = await Promise.all([
      this.open(userId)
        .where((t) => t.dueDate.in(deadlines))
        .all(),
      this.dueWhenPlanned(userId)
        .where((t) => t.plannedDate.in(deadlines))
        .all(),
    ]);
    return this.toTasks(userId, [...chosen, ...planned]);
  }

  async openDeadlinesFrom(userId: string, day: Day): Promise<Day[]> {
    const [chosen, planned] = await Promise.all([
      this.open(userId)
        .where((t) => t.dueDate.gte(day))
        .select('dueDate')
        .all(),
      this.dueWhenPlanned(userId)
        .where((t) => t.plannedDate.gte(day))
        .select('plannedDate')
        .all(),
    ]);
    const days = [
      ...chosen.map(({ dueDate }) => dueDate),
      ...planned.map(({ plannedDate }) => plannedDate),
    ];
    return [...new Set(days.flatMap((found) => found ?? []))];
  }

  async createAll(userId: string, tasks: NewTask[], now: Date): Promise<string[]> {
    if (tasks.length === 0) return [];
    const cipher = await this.vault.userCipher(this.db, userId);
    const rows = tasks.map(
      ({ title, notes, items, projectId, categoryId, plan, dueDate, occurrence }) => {
        const id = randomUUID();
        return {
          id,
          userId,
          projectId,
          categoryId,
          titleEnc: cipher.encrypt(title, at('title_enc', id)),
          notesEnc: cipher.encrypt(notes, at('notes_enc', id)),
          itemsEnc: cipher.encrypt(JSON.stringify(items), at('items_enc', id)),
          ...planColumns(plan),
          dueDate,
          ...occurrenceColumns(occurrence),
          createdAt: now,
        };
      },
    );
    await this.db.orm.public.Task.createAll(rows);
    return rows.map(({ id }) => id);
  }

  async update(userId: string, id: string, changes: TaskChanges): Promise<void> {
    const { title, notes, items, plan, occurrence, ...plain } = changes;
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.Task.where({ id, userId }).updateAll((t, { fns }) => ({
      ...plain,
      ...(title === undefined ? {} : { titleEnc: cipher.encrypt(title, at('title_enc', id)) }),
      ...(notes === undefined ? {} : { notesEnc: cipher.encrypt(notes, at('notes_enc', id)) }),
      ...(items === undefined
        ? {}
        : { itemsEnc: cipher.encrypt(JSON.stringify(items), at('items_enc', id)) }),
      ...(plan ? planColumns(plan) : {}),
      ...(occurrence === undefined ? {} : occurrenceColumns(occurrence)),
      version: fns.raw`${t.version} + 1`.returns('pg/int4@1'),
    }));
  }

  async removeOccurrences(userId: string, from: Occurrence, exceptId: string): Promise<Day[]> {
    const removed = await this.db.orm.public.Task.where({
      userId,
      seriesId: from.seriesId,
      completedAt: null,
    })
      .where((t) => t.occurrenceDate.gte(from.date))
      .where((t) => t.id.neq(exceptId))
      .deleteAll();
    return removed.flatMap(({ dueDate, plannedDate }) => dueDate ?? plannedDate ?? []);
  }

  async doneOccurrences(userId: string, from: Occurrence): Promise<Day[]> {
    const rows = await this.live(userId)
      .where({ seriesId: from.seriesId })
      .where((t) => t.occurrenceDate.gt(from.date))
      .where((t) => t.completedAt.isNotNull())
      .select('occurrenceDate')
      .all();
    return rows.flatMap(({ occurrenceDate }) => occurrenceDate ?? []);
  }

  async doneBetween(userId: string, from: Date, before: Date): Promise<(string | null)[]> {
    const rows = await this.live(userId)
      .where((t) => t.completedAt.gte(from))
      .where((t) => t.completedAt.lt(before))
      .select('categoryId')
      .all();
    return rows.map(({ categoryId }) => categoryId);
  }

  async openDueBetween(userId: string, from: Day, to: Day): Promise<CategoryDeadline[]> {
    const [chosen, planned] = await Promise.all([
      this.open(userId)
        .where((t) => t.dueDate.gte(from))
        .where((t) => t.dueDate.lte(to))
        .select('categoryId', 'dueDate')
        .all(),
      this.dueWhenPlanned(userId)
        .where((t) => t.plannedDate.gte(from))
        .where((t) => t.plannedDate.lte(to))
        .select('categoryId', 'plannedDate')
        .all(),
    ]);
    return [
      ...chosen.map(({ categoryId, dueDate }) => ({ categoryId, deadline: dueDate })),
      ...planned.map(({ categoryId, plannedDate }) => ({ categoryId, deadline: plannedDate })),
    ].flatMap(({ categoryId, deadline }) => (deadline ? [{ categoryId, deadline }] : []));
  }

  async deleteTrashedBefore(date: Date): Promise<number> {
    return this.db.orm.public.Task.where((t) => t.deletedAt.lt(date)).deleteAndCount();
  }

  private openWithDueDate(userId: string, from: Day, to: Day) {
    return this.open(userId)
      .where((t) => t.dueDate.gte(from))
      .where((t) => t.dueDate.lte(to));
  }

  private plannedBetween(userId: string, from: Day, to: Day) {
    return this.live(userId)
      .where((t) => t.plannedDate.gte(from))
      .where((t) => t.plannedDate.lte(to));
  }

  private live(userId: string) {
    return this.db.orm.public.Task.where({ userId, deletedAt: null });
  }

  private open(userId: string) {
    return this.live(userId).where({ completedAt: null });
  }

  /** Abertas sem prazo escolhido: vale o dia planejado. */
  private dueWhenPlanned(userId: string) {
    return this.open(userId).where({ dueDate: null });
  }

  private async toTasks(userId: string, rows: Row[]): Promise<Task[]> {
    if (rows.length === 0) return [];
    const [cipher, rules] = await Promise.all([
      this.vault.userCipher(this.db, userId),
      this.rules(userId, rows),
    ]);
    return rows.sort(inOrder).map((row) => this.toTask(row, cipher, rules));
  }

  private async rules(userId: string, rows: Row[]): Promise<Map<string, RepeatRule>> {
    const ids = [...new Set(rows.flatMap(({ seriesId }) => seriesId ?? []))];
    if (ids.length === 0) return new Map();
    const found = await this.db.orm.public.TaskSeries.where({ userId, endedAt: null })
      .where((s) => s.id.in(ids))
      .select('id', 'frequency', 'weekdays')
      .all();
    return new Map(
      found.map(({ id, frequency, weekdays }) => [id, { frequency, weekdays: [...weekdays] }]),
    );
  }

  private toTask(row: Row, cipher: FieldCipher, rules: Map<string, RepeatRule>): Task {
    const { id, seriesId, occurrenceDate } = row;
    return {
      id,
      title: cipher.decrypt(row.titleEnc, at('title_enc', id)),
      notes: cipher.decrypt(row.notesEnc, at('notes_enc', id)),
      items: openItems(cipher, row.itemsEnc, at('items_enc', id)),
      projectId: row.projectId,
      categoryId: row.categoryId,
      plan: { date: row.plannedDate, period: row.period, time: row.time },
      dueDate: row.dueDate,
      occurrence: seriesId && occurrenceDate ? { seriesId, date: occurrenceDate } : null,
      repeat: rules.get(seriesId ?? '') ?? null,
      completedAt: row.completedAt,
      version: row.version,
      deletedAt: row.deletedAt,
    };
  }
}
