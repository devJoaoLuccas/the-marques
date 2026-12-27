import { instantAt, type Day } from './day.js';

export const PERIODS = ['morning', 'afternoon', 'evening'] as const;
export type Period = (typeof PERIODS)[number];

/** Horas em que a manhã e a tarde terminam. A noite vai até o fim do dia. */
export interface DayPeriods {
  morningEnd: string;
  afternoonEnd: string;
}
export const DEFAULT_PERIODS: DayPeriods = { morningEnd: '12:00', afternoonEnd: '18:00' };
const DAY_END = '23:59';

/** Quando a pessoa pretende fazer a tarefa. Com horário, o período sai dele. */
export interface Plan {
  date: Day | null;
  period: Period | null;
  time: string | null;
}

export interface DaySettings {
  timezone: string;
  periods: DayPeriods;
}

/** Horas em HH:MM comparam certo como texto. */
export const periodOf = (time: string, { morningEnd, afternoonEnd }: DayPeriods): Period => {
  if (time < morningEnd) return 'morning';
  return time < afternoonEnd ? 'afternoon' : 'evening';
};

export const plannedPeriod = ({ period, time }: Plan, periods: DayPeriods): Period | null =>
  time === null ? period : periodOf(time, periods);

/** Sem período, a tarefa tem o dia todo: o prazo é o mesmo da noite. */
export const deadlinePeriod = (plan: Plan, periods: DayPeriods): Period =>
  plannedPeriod(plan, periods) ?? 'evening';

export const periodEndsAt = (day: Day, period: Period, settings: DaySettings): Date => {
  const { morningEnd, afternoonEnd } = settings.periods;
  const end = { morning: morningEnd, afternoon: afternoonEnd, evening: DAY_END }[period];
  return instantAt(day, end, settings.timezone);
};

/** Instante a partir do qual a tarefa não concluída está atrasada (TAR-07). */
export const lateAt = (plan: Plan, settings: DaySettings): Date | null =>
  plan.date === null
    ? null
    : periodEndsAt(plan.date, deadlinePeriod(plan, settings.periods), settings);
