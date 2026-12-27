/** Um item da lista de uma tarefa, como o que comprar ou separar. */
export interface ChecklistItem {
  id: string;
  text: string;
  /** Texto livre, como "2 kg". Vazio quando não importa. */
  quantity: string;
  done: boolean;
}

/** A mesma lista por fazer: cada repetição da tarefa começa do zero. */
export const unchecked = (items: ChecklistItem[]): ChecklistItem[] =>
  items.map((item) => ({ ...item, done: false }));

/** A lista com um item marcado ou desmarcado, ou nulo se ele não está nela. */
export const withDone = (
  items: ChecklistItem[],
  id: string,
  done: boolean,
): ChecklistItem[] | null =>
  items.some((item) => item.id === id)
    ? items.map((item) => (item.id === id ? { ...item, done } : item))
    : null;
