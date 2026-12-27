import type { Clock } from '../../../shared/clock.js';
import { todayIn, type Day } from '../domain/day.js';
import type { TarefasUnitOfWork, Task } from './ports.js';
import { toTaskView, type TaskView } from './task-view.js';

export class ReadTasks {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  between(userId: string, from: Day, to: Day): Promise<TaskView[]> {
    return this.views(userId, this.stores.tasks.between(userId, from, to));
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

  /** O dia da pessoa: o que é de hoje e o que ficou aberto de dias anteriores. */
  async today(userId: string) {
    const { tasks } = this.stores;
    const person = await this.stores.person(userId);
    const date = todayIn(person.timezone, this.deps.clock.now());
    const [late, today] = await Promise.all([
      tasks.openBefore(userId, date),
      tasks.between(userId, date, date),
    ]);
    const view = (task: Task) => toTaskView(task, person);
    return { date, late: late.map(view), tasks: today.map(view) };
  }

  private get stores() {
    return this.deps.unitOfWork.stores;
  }

  private async views(userId: string, found: Promise<Task[]>): Promise<TaskView[]> {
    const [person, tasks] = await Promise.all([this.stores.person(userId), found]);
    return tasks.map((task) => toTaskView(task, person));
  }
}
