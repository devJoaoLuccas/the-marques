import type { Clock } from '../../../shared/clock.js';
import { notFound } from '../../../shared/errors/app-error.js';
import { todayIn } from '../domain/day.js';
import { progressOf, type TaskCount } from '../domain/progress.js';
import type { Project, TarefasUnitOfWork } from './ports.js';
import { toTaskView } from './task-view.js';

const EMPTY: TaskCount = { done: 0, total: 0 };

const toProjectView = ({ id, name }: Project, count = EMPTY) => ({
  id,
  name,
  ...count,
  progress: progressOf(count),
});

export class Projects {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  async list(userId: string) {
    const [projects, counts] = await Promise.all([
      this.stores.projects.list(userId),
      this.counts(userId),
    ]);
    return projects.map((project) => toProjectView(project, counts.get(project.id)));
  }

  async get(userId: string, id: string) {
    const project = await this.stores.projects.find(userId, id);
    if (!project) throw notFound();
    const [person, counts, tasks] = await Promise.all([
      this.stores.person(userId),
      this.counts(userId),
      this.stores.tasks.ofProject(userId, id),
    ]);
    return {
      ...toProjectView(project, counts.get(id)),
      tasks: tasks.map((task) => toTaskView(task, person)),
    };
  }

  async create(userId: string, name: string) {
    const id = await this.deps.unitOfWork.transaction(userId, ({ projects }) =>
      projects.create(userId, name, this.deps.clock.now()),
    );
    return toProjectView({ id, name });
  }

  async rename(userId: string, id: string, name: string) {
    await this.deps.unitOfWork.transaction(userId, async ({ projects }) => {
      if (!(await projects.find(userId, id))) throw notFound();
      await projects.rename(userId, id, name);
    });
    return toProjectView({ id, name }, (await this.counts(userId)).get(id));
  }

  remove(userId: string, id: string): Promise<void> {
    return this.deps.unitOfWork.transaction(userId, async ({ projects }) => {
      if (!(await projects.find(userId, id))) throw notFound();
      await projects.remove(userId, id);
    });
  }

  private get stores() {
    return this.deps.unitOfWork.stores;
  }

  private async counts(userId: string) {
    const { timezone } = await this.stores.person(userId);
    return this.stores.projects.counts(userId, todayIn(timezone, this.deps.clock.now()));
  }
}
