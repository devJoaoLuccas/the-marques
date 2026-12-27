import { addDays, daysBetween, instantAt, numericDay, type Day } from './day.js';
import { shorten } from './late-notice.js';

const DIGEST_TIME = '08:00';
/** Quantos dias antes do prazo a tarefa começa a aparecer em "A vencer" e no resumo. */
export const UPCOMING_DAYS = 3;
const SHOWN = 10;

export const digestAt = (day: Day, timezone: string): Date => instantAt(day, DIGEST_TIME, timezone);

export interface DigestTask {
  title: string;
  deadline: Day;
}

const inDays = (days: number) => (days === 1 ? 'vence amanhã' : `vence em ${days} dias`);
const count = (tasks: unknown[], one: string, many: string) =>
  tasks.length === 0 ? [] : [`${tasks.length} ${tasks.length === 1 ? one : many}`];

/** O resumo da manhã, ou nulo quando não há o que avisar. */
export function digestOf(tasks: readonly DigestTask[], today: Day) {
  const sorted = [...tasks].sort((a, b) => a.deadline.localeCompare(b.deadline));
  const last = addDays(today, UPCOMING_DAYS);
  const late = sorted.filter(({ deadline }) => deadline < today);
  const due = sorted.filter(({ deadline }) => deadline === today);
  const soon = sorted.filter(({ deadline }) => deadline > today && deadline <= last);
  const section = (title: string, group: DigestTask[], detail?: (deadline: Day) => string) => {
    if (group.length === 0) return [];
    const items = group
      .slice(0, SHOWN)
      .map(({ title: name, deadline }) =>
        detail ? `${shorten(name)} (${detail(deadline)})` : shorten(name),
      );
    const rest = group.length - items.length;
    return [{ title, items: rest > 0 ? [...items, `e mais ${rest}`] : items }];
  };
  const sections = [
    ...section('Vence hoje', due),
    ...section('A vencer', soon, (deadline) => inDays(daysBetween(today, deadline))),
    ...section('Atrasadas', late, (deadline) => `prazo ${numericDay(deadline)}`),
  ];
  if (sections.length === 0) return null;
  // O assunto aparece na tela bloqueada do celular: leva os números, e não os títulos.
  const subject = [
    ...count(due, 'tarefa vence hoje', 'tarefas vencem hoje'),
    ...count(soon, 'a vencer', 'a vencer'),
    ...count(late, 'atrasada', 'atrasadas'),
  ].join(', ');
  return { subject: `Seu dia: ${subject}`, sections };
}
