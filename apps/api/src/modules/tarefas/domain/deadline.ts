import { addDays, instantAt, type Day } from './day.js';
import type { Plan } from './period.js';

/** O aviso sai na manhã seguinte ao prazo, e não de madrugada. */
const NOTICE_TIME = '08:00';

/** O prazo escolhido ou, sem ele, o dia planejado. */
export const deadlineOf = ({ dueDate, plan }: { dueDate: Day | null; plan: Plan }): Day | null =>
  dueDate ?? plan.date;

/** A tarefa não concluída atrasa quando o dia do prazo termina (TAR-07). */
export const lateAt = (deadline: Day, timezone: string): Date =>
  instantAt(addDays(deadline, 1), '00:00', timezone);

export const noticeAt = (deadline: Day, timezone: string): Date =>
  instantAt(addDays(deadline, 1), NOTICE_TIME, timezone);
