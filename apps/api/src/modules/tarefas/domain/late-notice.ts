const LONGEST = 80;
const SHOWN = 2;

export const shorten = (title: string) =>
  title.length > LONGEST ? `${title.slice(0, LONGEST - 1).trimEnd()}…` : title;

/** Um aviso só para todas as tarefas com o mesmo prazo. */
export function lateNotice(titles: readonly string[]) {
  const names = titles.map(shorten);
  const rest = names.length - SHOWN;
  const list = rest > 0 ? `${names.slice(0, SHOWN).join(', ')} e mais ${rest}` : names.join(' e ');
  return {
    title: names.length === 1 ? 'Tarefa atrasada' : `${names.length} tarefas atrasadas`,
    body: `O prazo passou: ${list}.`,
  };
}
