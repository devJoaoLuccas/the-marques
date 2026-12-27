import type { Day } from './day.js';

export const PERIODS = ['morning', 'afternoon', 'evening'] as const;
export type Period = (typeof PERIODS)[number];

/** Horas em que a manhã e a tarde terminam. A noite vai até o fim do dia. */
export interface DayPeriods {
  morningEnd: string;
  afternoonEnd: string;
}
export const DEFAULT_PERIODS: DayPeriods = { morningEnd: '12:00', afternoonEnd: '18:00' };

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
