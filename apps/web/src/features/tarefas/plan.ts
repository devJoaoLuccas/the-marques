import type { Schemas } from '@marques/api-client';
import { addDays, shortDay, type Day } from '../../shared/lib/day';

export type Task = Schemas['Task'];
export type Period = NonNullable<Task['period']>;
export type RepeatRule = Schemas['RepeatRule'];
export type DayPeriods = Schemas['DayPeriods'];

/** Quando a pessoa pretende fazer a tarefa. */
export type Plan = Pick<Task, 'date' | 'period' | 'time'>;
export const NO_PLAN: Plan = { date: null, period: null, time: null };

/** Um lugar do dia. Sem período, a tarefa tem o dia todo. */
export type Slot = Period | null;
export const SLOTS: Slot[] = [null, 'morning', 'afternoon', 'evening'];

const NAMES: Record<Period, string> = { morning: 'Manhã', afternoon: 'Tarde', evening: 'Noite' };
export const slotName = (slot: Slot) => (slot ? NAMES[slot] : 'Dia todo');

export const periodOf = (time: string, { morningEnd, afternoonEnd }: DayPeriods): Period => {
  if (time < morningEnd) return 'morning';
  return time < afternoonEnd ? 'afternoon' : 'evening';
};

/** Leva a tarefa para outro lugar. O horário só fica se couber no período novo. */
export const planAt = (task: Plan, date: Day | null, slot: Slot): Plan => {
  if (date === null) return NO_PLAN;
  return { date, period: slot, time: task.period === slot ? task.time : null };
};

/** Um passo com o teclado: dias para os lados, períodos para cima e para baixo. */
export function stepPlan(task: Plan, key: string): Plan | null {
  if (!task.date) return null;
  if (key === 'ArrowLeft') return planAt(task, addDays(task.date, -1), task.period);
  if (key === 'ArrowRight') return planAt(task, addDays(task.date, 1), task.period);
  const step = { ArrowUp: -1, ArrowDown: 1 }[key];
  const slot = step && SLOTS[SLOTS.indexOf(task.period) + step];
  return slot === undefined || step === undefined ? null : planAt(task, task.date, slot as Slot);
}

export const placeName = ({ date, period, time }: Plan) =>
  date ? `${shortDay(date)}, ${time ?? slotName(period).toLowerCase()}` : 'sem dia';

export const isLate = (task: Task, now: Date) =>
  !task.completedAt && task.lateAt !== null && new Date(task.lateAt) <= now;

/** O prazo escolhido ou, sem ele, o dia planejado. */
export const deadlineOf = ({ dueDate, date }: Pick<Task, 'dueDate' | 'date'>) => dueDate ?? date;

/** Com horário primeiro, na ordem do relógio. As outras ficam na ordem em que chegaram. */
export const inOrder = <T extends Task>(tasks: T[]): T[] =>
  [...tasks].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));

/** "2 de 5 feitas" */
export const doneText = (done: number, total: number) =>
  `${done} de ${total} ${total === 1 ? 'feita' : 'feitas'}`;

const REPEATS = { daily: 'Todo dia', weekly: 'Toda semana', monthly: 'Todo mês' };
export const repeatName = ({ frequency }: RepeatRule) => REPEATS[frequency];
