import { deadlineOf, lateAt } from '../domain/deadline.js';
import { plannedPeriod, type DaySettings } from '../domain/period.js';
import type { Task } from './ports.js';

/** A tarefa como o app mostra, com o período e o prazo já calculados. */
export const toTaskView = (task: Task, settings: DaySettings) => {
  const deadline = deadlineOf(task);
  return {
    id: task.id,
    title: task.title,
    notes: task.notes,
    items: task.items,
    projectId: task.projectId,
    categoryId: task.categoryId,
    date: task.plan.date,
    period: plannedPeriod(task.plan, settings.periods),
    time: task.plan.time,
    /** Vazio quando o prazo é o dia planejado. */
    dueDate: task.dueDate,
    repeat: task.repeat,
    completedAt: task.completedAt,
    /** Instante em que ela atrasa, se continuar aberta. */
    lateAt: deadline === null ? null : lateAt(deadline, settings.timezone),
    version: task.version,
  };
};
export type TaskView = ReturnType<typeof toTaskView>;
