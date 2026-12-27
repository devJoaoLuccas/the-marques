import type { Period } from './period.js';

const FROM: Record<Period, string> = {
  morning: 'da manhã',
  afternoon: 'da tarde',
  evening: 'do dia',
};
const LONGEST = 80;
const SHOWN = 2;

const shorten = (title: string) =>
  title.length > LONGEST ? `${title.slice(0, LONGEST - 1).trimEnd()}…` : title;

/** Um aviso só para todas as tarefas que atrasam juntas. */
export function lateNotice(titles: readonly string[], period: Period) {
  const names = titles.map(shorten);
  const from = FROM[period];
  if (names.length === 1) {
    return { title: 'Tarefa atrasada', body: `Ficou ${from}: ${names.join('')}.` };
  }
  const rest = names.length - SHOWN;
  const list = rest > 0 ? `${names.slice(0, SHOWN).join(', ')} e mais ${rest}` : names.join(' e ');
  return { title: `${names.length} tarefas atrasadas`, body: `Ficaram ${from}: ${list}.` };
}
