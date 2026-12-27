import type { Clock } from '../../../shared/clock.js';
import { addDays, todayIn, type Day } from '../domain/day.js';
import type { TarefasUnitOfWork, Task } from './ports.js';
import { toTaskView, type TaskView } from './task-view.js';

/** Quantos dias antes do prazo a tarefa entra em "A vencer". */
const UPCOMING_DAYS = 3;

export class ReadTasks {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  calendar(userId: string, from: Day, to: Day): Promise<TaskView[]> {
    return this.views(userId, this.stores.tasks.inCalendar(userId, from, to));
  }

  withoutDate(userId: string): Promise<TaskView[]> {
    return this.views(userId, this.stores.tasks.withoutDate(userId));
  }

  async trash(userId: string) {
    const [person, tasks] = await Promise.all([
      this.stores.person(userId),
      this.stores.tasks.trashed(userId),
    ]);
    return tasks.flatMap(({ deletedAt, ...task }) =>
      deletedAt ? [{ ...toTaskView({ ...task, deletedAt }, person), deletedAt }] : [],
    );
  }

  /** O dia da pessoa: o que é de hoje, o que ficou pendente e o que está perto de vencer. */
  async today(userId: string) {
    const { tasks } = this.stores;
    const person = await this.stores.person(userId);
    const date = todayIn(person.timezone, this.deps.clock.now());
    const [pending, today, due] = await Promise.all([
      tasks.pending(userId, date),
      tasks.between(userId, date, date),
      tasks.dueBetween(userId, addDays(date, 1), addDays(date, UPCOMING_DAYS)),
    ]);
    const view = (task: Task) => toTaskView(task, person);
    // As de dias anteriores já estão nas pendentes, e as de hoje, no dia.
    const upcoming = due.filter(({ plan }) => plan.date === null || plan.date > date);
    return {
      date,
      pending: pending.map(view),
      upcoming: upcoming.map(view),
      tasks: today.map(view),
    };
  }

  private get stores() {
    return this.deps.unitOfWork.stores;
  }

  private async views(userId: string, found: Promise<Task[]>): Promise<TaskView[]> {
    const [person, tasks] = await Promise.all([this.stores.person(userId), found]);
    return tasks.map((task) => toTaskView(task, person));
  }
}
