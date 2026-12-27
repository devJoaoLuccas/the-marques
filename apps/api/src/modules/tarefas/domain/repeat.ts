import { Temporal } from 'temporal-polyfill';
import { addDays, weekdayOf, type Day } from './day.js';

export const FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface RepeatRule {
  frequency: Frequency;
  /** De 1 (segunda) a 7 (domingo). Só a repetição semanal usa. */
  weekdays: number[];
}

/** Até quantos dias à frente as ocorrências já existem como tarefas. */
export const HORIZON_DAYS = 60;

const matches = ({ frequency, weekdays }: RepeatRule, startsOn: Day, day: Day): boolean => {
  if (frequency === 'daily') return true;
  if (frequency === 'weekly') return weekdays.includes(weekdayOf(day));
  const wanted = Temporal.PlainDate.from(startsOn).day;
  const date = Temporal.PlainDate.from(day);
  return date.day === Math.min(wanted, date.daysInMonth);
};

/** Dias da regra entre `from` e `to`, com os dois incluídos. */
export function occurrencesBetween(rule: RepeatRule, startsOn: Day, from: Day, to: Day): Day[] {
  const found: Day[] = [];
  for (let day = from < startsOn ? startsOn : from; day <= to; day = addDays(day, 1)) {
    if (matches(rule, startsOn, day)) found.push(day);
  }
  return found;
}

/** O primeiro dia que a regra aceita, a partir do dia escolhido. */
export function firstOccurrence(rule: RepeatRule, from: Day): Day {
  const [first] = occurrencesBetween(rule, from, from, addDays(from, 6));
  if (!first) throw new Error('A regra de repetição não tem nenhum dia.');
  return first;
}

/** Último dia que já deve ter ocorrências. Uma série futura tem pelo menos a primeira. */
export const horizonFor = (startsOn: Day, today: Day): Day => {
  const horizon = addDays(today, HORIZON_DAYS);
  return startsOn > horizon ? startsOn : horizon;
};
