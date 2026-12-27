import { notFound } from '../../../shared/errors/app-error.js';
import { fullDay } from '../domain/day.js';
import { deadlineOf } from '../domain/deadline.js';
import type { ChecklistPrinter, TarefasUnitOfWork } from './ports.js';

export class ExportChecklist {
  constructor(
    private readonly deps: { unitOfWork: TarefasUnitOfWork; printer: ChecklistPrinter },
  ) {}

  async execute(userId: string, id: string): Promise<Buffer> {
    const { tasks, categories } = this.deps.unitOfWork.stores;
    const task = await tasks.find(userId, id);
    if (!task || task.deletedAt || task.items.length === 0) throw notFound();
    const category = task.categoryId && (await categories.find(userId, task.categoryId));
    const deadline = deadlineOf(task);
    const done = task.items.filter((item) => item.done).length;
    return this.deps.printer.print({
      title: task.title,
      facts: [
        { name: 'Prazo', value: deadline ? fullDay(deadline) : 'Sem prazo' },
        ...(category ? [{ name: 'Categoria', value: category.name }] : []),
        { name: 'Itens', value: `${done} de ${task.items.length}` },
      ],
      items: task.items,
    });
  }
}
