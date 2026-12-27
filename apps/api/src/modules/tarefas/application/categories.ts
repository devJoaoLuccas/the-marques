import type { Clock } from '../../../shared/clock.js';
import { notFound } from '../../../shared/errors/app-error.js';
import { addDays, instantAt, type Day } from '../domain/day.js';
import { metricsOf } from '../domain/metrics.js';
import { lateAt } from '../domain/period.js';
import { invalidField } from './errors.js';
import type { Category, TarefasUnitOfWork } from './ports.js';

const toView = ({ id, name }: Category, all: Category[] = []) => ({
  id,
  name,
  subcategories: all
    .filter(({ parentId }) => parentId === id)
    .map((sub) => ({ id: sub.id, name: sub.name })),
});

export class Categories {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  async list(userId: string) {
    const all = await this.stores.categories.list(userId);
    return all.filter(({ parentId }) => parentId === null).map((category) => toView(category, all));
  }

  create(userId: string, input: Omit<Category, 'id'>) {
    return this.deps.unitOfWork.transaction(userId, async ({ categories }) => {
      if (input.parentId) {
        const parent = await categories.find(userId, input.parentId);
        if (!parent) {
          throw invalidField('parentId', 'Esta categoria não existe mais. Escolha outra.');
        }
        if (parent.parentId) {
          throw invalidField('parentId', 'Uma subcategoria não pode ter outras dentro dela.');
        }
      }
      const id = await categories.create(userId, input, this.deps.clock.now());
      return { id, name: input.name };
    });
  }

  rename(userId: string, id: string, name: string) {
    return this.deps.unitOfWork.transaction(userId, async ({ categories }) => {
      if (!(await categories.find(userId, id))) throw notFound();
      await categories.rename(userId, id, name);
      return { id, name };
    });
  }

  remove(userId: string, id: string): Promise<void> {
    return this.deps.unitOfWork.transaction(userId, async ({ categories }) => {
      const category = await categories.find(userId, id);
      if (!category) throw notFound();
      await categories.remove(userId, category);
    });
  }

  /** O que foi concluído no período e o que foi planejado para ele e está atrasado agora. */
  async metrics(userId: string, from: Day, to: Day) {
    const { categories, tasks } = this.stores;
    const person = await this.stores.person(userId);
    const startOf = (day: Day) => instantAt(day, '00:00', person.timezone);
    const [all, done, open] = await Promise.all([
      categories.list(userId),
      tasks.doneBetween(userId, startOf(from), startOf(addDays(to, 1))),
      tasks.openBetween(userId, from, to),
    ]);
    const now = this.deps.clock.now();
    const late = open.filter(({ plan }) => {
      const deadline = lateAt(plan, person);
      return deadline !== null && deadline <= now;
    });
    return metricsOf(
      all,
      done,
      late.map(({ categoryId }) => categoryId),
    );
  }

  private get stores() {
    return this.deps.unitOfWork.stores;
  }
}
