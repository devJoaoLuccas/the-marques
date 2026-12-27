import { lateAt, plannedPeriod, type DaySettings } from '../domain/period.js';
import type { Task } from './ports.js';

/** A tarefa como o app mostra, com o período e o prazo já calculados. */
export const toTaskView = (task: Task, settings: DaySettings) => ({
  id: task.id,
  title: task.title,
  notes: task.notes,
  projectId: task.projectId,
  categoryId: task.categoryId,
  date: task.plan.date,
  period: plannedPeriod(task.plan, settings.periods),
  time: task.plan.time,
  repeat: task.repeat,
  completedAt: task.completedAt,
  /** Instante em que ela atrasa, se continuar aberta. */
  lateAt: lateAt(task.plan, settings),
  version: task.version,
});
export type TaskView = ReturnType<typeof toTaskView>;
