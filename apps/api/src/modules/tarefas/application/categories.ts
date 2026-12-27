import type { Clock } from '../../../shared/clock.js';
import { notFound } from '../../../shared/errors/app-error.js';
import { addDays, instantAt, todayIn, type Day } from '../domain/day.js';
import { lateAt } from '../domain/deadline.js';
import { metricsOf } from '../domain/metrics.js';
import { categoryInUse, invalidField } from './errors.js';
import type {
  Category,
  CategoryChange,
  CategoryUse,
  NewCategory,
  TarefasUnitOfWork,
} from './ports.js';

const NO_USE: CategoryUse = { open: 0, done: 0, linked: 0 };
const sum = (uses: CategoryUse[]) =>
  uses.reduce(
    (total, { open, done, linked }) => ({
      open: total.open + open,
      done: total.done + done,
      linked: total.linked + linked,
    }),
    NO_USE,
  );

export class Categories {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  /** Os números de uma categoria somam os das subcategorias dela. */
  async list(userId: string) {
    const { categories, person } = this.stores;
    const today = todayIn((await person(userId)).timezone, this.deps.clock.now());
    const [all, uses] = await Promise.all([
      categories.list(userId),
      categories.uses(userId, today),
    ]);
    const childrenOf = (id: string) => all.filter(({ parentId }) => parentId === id);
    const toView = ({ id, name, icon, active }: Category) => {
      const { open, done, linked } = sum(
        [id, ...childrenOf(id).map((sub) => sub.id)].map((each) => uses.get(each) ?? NO_USE),
      );
      return { id, name, icon, active, open, done, canDelete: linked === 0 };
    };
    return all
      .filter(({ parentId }) => parentId === null)
      .map((category) => ({
        ...toView(category),
        subcategories: childrenOf(category.id).map(toView),
      }));
  }

  create(userId: string, input: NewCategory) {
    return this.deps.unitOfWork.transaction(userId, async ({ categories }) => {
      if (input.parentId) {
        const parent = await categories.find(userId, input.parentId);
        if (!parent) {
          throw invalidField('parentId', 'Esta categoria não existe mais. Escolha outra.');
        }
        if (!parent.active) {
          throw invalidField('parentId', 'Esta categoria está inativa. Reative-a primeiro.');
        }
        if (parent.parentId) {
          throw invalidField('parentId', 'Uma subcategoria não pode ter outras dentro dela.');
        }
      }
      const id = await categories.create(userId, input, this.deps.clock.now());
      return { id, name: input.name };
    });
  }

  edit(userId: string, id: string, change: CategoryChange) {
    return this.deps.unitOfWork.transaction(userId, async ({ categories }) => {
      if (!(await categories.find(userId, id))) throw notFound();
      await categories.edit(userId, id, change);
      return { id, name: change.name };
    });
  }

  setActive(userId: string, id: string, active: boolean) {
    return this.deps.unitOfWork.transaction(userId, async ({ categories }) => {
      const category = await categories.find(userId, id);
      if (!category) throw notFound();
      await categories.setActive(userId, id, active);
      return { id, name: category.name };
    });
  }

  /** Com alguma tarefa, dela ou de uma subcategoria, não dá: o histórico se perderia. */
  remove(userId: string, id: string): Promise<void> {
    return this.deps.unitOfWork.transaction(userId, async (stores) => {
      const { categories } = stores;
      const category = await categories.find(userId, id);
      if (!category) throw notFound();
      const [all, uses] = await Promise.all([
        categories.list(userId),
        categories.uses(
          userId,
          todayIn((await stores.person(userId)).timezone, this.deps.clock.now()),
        ),
      ]);
      const mine = all.filter((other) => other.id === id || other.parentId === id);
      if (mine.some((each) => uses.has(each.id))) throw categoryInUse();
      await categories.remove(userId, category);
    });
  }

  /** O que foi concluído no período e o que tinha o prazo nele e está atrasado agora. */
  async metrics(userId: string, from: Day, to: Day) {
    const { categories, tasks } = this.stores;
    const person = await this.stores.person(userId);
    const startOf = (day: Day) => instantAt(day, '00:00', person.timezone);
    const [all, done, open] = await Promise.all([
      categories.list(userId),
      tasks.doneBetween(userId, startOf(from), startOf(addDays(to, 1))),
      tasks.openDueBetween(userId, from, to),
    ]);
    const now = this.deps.clock.now();
    const late = open.filter(({ deadline }) => lateAt(deadline, person.timezone) <= now);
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
