import type { Clock } from '../../../shared/clock.js';
import { notFound } from '../../../shared/errors/app-error.js';
import { unchecked, withDone } from '../domain/checklist.js';
import { addDays, daysBetween, todayIn, type Day } from '../domain/day.js';
import { deadlineOf } from '../domain/deadline.js';
import type { Plan } from '../domain/period.js';
import {
  firstOccurrence,
  HORIZON_DAYS,
  horizonFor,
  occurrencesBetween,
  type RepeatRule,
} from '../domain/repeat.js';
import { invalidField, staleVersion } from './errors.js';
import { syncLateNotices } from './late-notices.js';
import type {
  PersonDay,
  Series,
  TarefasStores,
  TarefasUnitOfWork,
  Task,
  TaskContent,
} from './ports.js';
import { toTaskView, type TaskView } from './task-view.js';

/** `one`: só esta tarefa. `following`: esta e as próximas da mesma repetição. */
export type Scope = 'one' | 'following';

export interface TaskInput {
  content: TaskContent;
  plan: Plan;
  /** Vazio: o prazo é o dia planejado. */
  dueDate: Day | null;
  repeat: RepeatRule | null;
}

/** O que uma mudança precisa saber, e os prazos em que os avisos terão de ser refeitos. */
interface Change {
  stores: TarefasStores;
  userId: string;
  person: PersonDay;
  now: Date;
  touch: (deadline: Day | null) => void;
}

interface EndedSeries {
  /** Dias à frente em que já há uma ocorrência concluída. */
  done: Day[];
  series: Series | null;
}
const NOTHING_ENDED: EndedSeries = { done: [], series: null };

export class ChangeTasks {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  create(userId: string, input: TaskInput): Promise<TaskView> {
    return this.change(userId, async (change) => {
      await this.requireOwned(change, input.content);
      if (input.repeat) return this.startSeries(change, { ...input, repeat: input.repeat });
      const [id = ''] = await change.stores.tasks.createAll(
        userId,
        [{ ...input.content, plan: input.plan, dueDate: input.dueDate, occurrence: null }],
        change.now,
      );
      change.touch(deadlineOf(input));
      return id;
    });
  }

  edit(
    userId: string,
    id: string,
    input: TaskInput & { version: number; scope: Scope },
  ): Promise<TaskView> {
    const { content, plan, dueDate, repeat, version, scope } = input;
    return this.change(userId, async (change) => {
      const task = await this.current(change, id, version);
      await this.requireOwned(change, content, task.categoryId);
      if (task.occurrence && scope === 'one') {
        return this.apply(change, task, { ...content, plan, dueDate });
      }
      const ended = await this.endSeries(change, task);
      if (repeat) return this.startSeries(change, { content, plan, dueDate, repeat }, task, ended);
      return this.apply(change, task, { ...content, plan, dueDate, occurrence: null });
    });
  }

  replan(userId: string, id: string, plan: Plan, version: number): Promise<TaskView> {
    return this.change(userId, async (change) => {
      const task = await this.current(change, id, version);
      // Sem dia, o prazo que vinha dele fica guardado: a tarefa não pode perder o prazo.
      const dueDate = plan.date === null ? deadlineOf(task) : task.dueDate;
      return this.apply(change, task, { plan, dueDate });
    });
  }

  /** Marca ou desmarca um item da lista. A tarefa só é concluída quando a pessoa pedir. */
  checkItem(userId: string, id: string, itemId: string, done: boolean): Promise<TaskView> {
    return this.change(userId, async (change) => {
      const task = await this.current(change, id);
      const items = withDone(task.items, itemId, done);
      if (!items) throw notFound();
      return this.apply(change, task, { items });
    });
  }

  /** Repetir o pedido não muda nada: a hora da conclusão é a da primeira vez. */
  complete(userId: string, id: string): Promise<TaskView> {
    return this.change(userId, async (change) => {
      const task = await this.current(change, id);
      return task.completedAt ? id : this.apply(change, task, { completedAt: change.now });
    });
  }

  reopen(userId: string, id: string): Promise<TaskView> {
    return this.change(userId, async (change) => {
      const task = await this.current(change, id);
      return task.completedAt ? this.apply(change, task, { completedAt: null }) : id;
    });
  }

  async remove(userId: string, id: string, scope: Scope): Promise<void> {
    await this.change(userId, async (change) => {
      const task = await this.current(change, id);
      if (task.occurrence && scope === 'following') await this.endSeries(change, task);
      return this.apply(change, task, { deletedAt: change.now });
    });
  }

  restore(userId: string, id: string): Promise<TaskView> {
    return this.change(userId, async (change) => {
      const task = await change.stores.tasks.find(userId, id);
      if (!task) throw notFound();
      return task.deletedAt ? this.apply(change, task, { deletedAt: null }) : id;
    });
  }

  /** Faz a mudança e os avisos dela na mesma transação e devolve a tarefa como ficou. */
  private change(userId: string, work: (change: Change) => Promise<string>): Promise<TaskView> {
    return this.deps.unitOfWork.transaction(userId, async (stores) => {
      const now = this.deps.clock.now();
      const person = await stores.person(userId);
      const touched = new Set<Day>();
      const touch = (day: Day | null) => {
        if (day) touched.add(day);
      };
      const id = await work({ stores, userId, person, now, touch });
      await syncLateNotices(stores, userId, touched, person, now);
      const task = await stores.tasks.find(userId, id);
      if (!task) throw notFound();
      return toTaskView(task, person);
    });
  }

  private async current({ stores, userId }: Change, id: string, version?: number): Promise<Task> {
    const task = await stores.tasks.find(userId, id);
    if (!task || task.deletedAt) throw notFound();
    if (version !== undefined && task.version !== version) throw staleVersion();
    return task;
  }

  private async requireOwned(
    { stores, userId }: Change,
    { projectId, categoryId }: TaskContent,
    /** A que a tarefa já tem continua valendo, mesmo inativa. */
    currentCategory: string | null = null,
  ): Promise<void> {
    if (categoryId && categoryId !== currentCategory) {
      const category = await stores.categories.find(userId, categoryId);
      if (!category) {
        throw invalidField('categoryId', 'Esta categoria não existe mais. Escolha outra.');
      }
      const parent = category.parentId && (await stores.categories.find(userId, category.parentId));
      if (!category.active || (parent && !parent.active)) {
        throw invalidField('categoryId', 'Esta categoria está inativa. Escolha outra.');
      }
    }
    if (projectId && !(await stores.projects.find(userId, projectId))) {
      throw invalidField('projectId', 'Este projeto não existe mais. Escolha outro.');
    }
  }

  private async apply(
    { stores, userId, touch }: Change,
    task: Task,
    changes: Parameters<TarefasStores['tasks']['update']>[2],
  ): Promise<string> {
    await stores.tasks.update(userId, task.id, changes);
    touch(deadlineOf(task));
    touch(deadlineOf({ ...task, ...changes }));
    return task.id;
  }

  /** Cria a regra e as ocorrências dos próximos dias. Uma tarefa que já existe vira a primeira. */
  private async startSeries(
    change: Change,
    { content, plan, dueDate, repeat }: TaskInput & { repeat: RepeatRule },
    existing?: Task,
    { done, series }: EndedSeries = NOTHING_ENDED,
  ): Promise<string> {
    const { stores, userId, person, now, touch } = change;
    const today = todayIn(person.timezone, now);
    if (!plan.date) throw invalidField('date', 'Escolha o dia em que a repetição começa.');
    if (plan.date < addDays(today, -HORIZON_DAYS)) {
      throw invalidField('date', `A repetição pode começar até ${HORIZON_DAYS} dias atrás.`);
    }
    const dueAfter = dueDate === null ? null : daysBetween(plan.date, dueDate);
    if (dueAfter !== null && dueAfter < 0) {
      throw invalidField('dueDate', 'Se a tarefa se repete, o prazo não pode ser antes do dia.');
    }
    const first = firstOccurrence(repeat, plan.date);
    // Dia 31 que caiu em 28 de fevereiro: a regra nova continua sendo a do dia 31.
    const sameMonthlyDay =
      series?.rule.frequency === 'monthly' &&
      repeat.frequency === 'monthly' &&
      plan.date === existing?.occurrence?.date;
    const startsOn = sameMonthlyDay ? series.startsOn : first;
    const until = horizonFor(first, today);
    const fresh = { ...content, items: unchecked(content.items) };
    const seriesId = await stores.series.create({
      ...fresh,
      userId,
      rule: repeat,
      startsOn,
      period: plan.period,
      time: plan.time,
      dueAfter,
      generatedUntil: until,
    });
    const occurrence = (date: Day) => ({
      ...fresh,
      plan: { ...plan, date },
      dueDate: dueAfter === null ? null : addDays(date, dueAfter),
      occurrence: { seriesId, date },
    });
    const later = occurrencesBetween(repeat, startsOn, addDays(first, 1), until).filter(
      (day) => !done.includes(day),
    );
    const touchDeadline = (date: Day) => touch(addDays(date, dueAfter ?? 0));
    later.forEach(touchDeadline);
    if (existing) {
      await stores.tasks.createAll(userId, later.map(occurrence), now);
      return this.apply(change, existing, { ...occurrence(first), items: content.items });
    }
    touchDeadline(first);
    const [id = ''] = await stores.tasks.createAll(userId, [first, ...later].map(occurrence), now);
    return id;
  }

  /** Encerra a repetição a partir desta ocorrência. */
  private async endSeries(
    { stores, userId, now, touch }: Change,
    { id, occurrence }: Task,
  ): Promise<EndedSeries> {
    if (!occurrence) return NOTHING_ENDED;
    const series = await stores.series.findActive(occurrence.seriesId);
    const done = await stores.tasks.doneOccurrences(userId, occurrence);
    (await stores.tasks.removeOccurrences(userId, occurrence, id)).forEach(touch);
    await stores.series.end(userId, occurrence.seriesId, now);
    return { done, series };
  }
}
