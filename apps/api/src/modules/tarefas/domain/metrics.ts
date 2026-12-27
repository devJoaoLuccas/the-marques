export interface CategoryNode {
  id: string;
  name: string;
  parentId: string | null;
}

interface Tally {
  done: number;
  late: number;
}

/** Sem `id` e sem nome, é o que ficou sem categoria ou, dentro de uma, sem subcategoria. */
export interface MetricRow extends Tally {
  id: string | null;
  name: string | null;
}

export interface CategoryMetric extends MetricRow {
  subcategories: MetricRow[];
}

const byDone = (a: MetricRow, b: MetricRow) => b.done - a.done || b.late - a.late;
const used = ({ done, late }: Tally) => done + late > 0;
const sum = (rows: Tally[]): Tally => ({
  done: rows.reduce((total, { done }) => total + done, 0),
  late: rows.reduce((total, { late }) => total + late, 0),
});

/** Conta concluídas e atrasadas por categoria. Cada item é a categoria de uma tarefa. */
export function metricsOf(
  categories: CategoryNode[],
  done: (string | null)[],
  late: (string | null)[],
): Tally & { categories: CategoryMetric[] } {
  const tallies = new Map<string | null, Tally>();
  const count = (ids: (string | null)[], key: keyof Tally) => {
    for (const id of ids) {
      const tally = tallies.get(id) ?? { done: 0, late: 0 };
      tallies.set(id, { ...tally, [key]: tally[key] + 1 });
    }
  };
  count(done, 'done');
  count(late, 'late');
  const row = (id: string | null, name: string | null): MetricRow => ({
    id,
    name,
    ...(tallies.get(id) ?? { done: 0, late: 0 }),
  });
  const groups = categories
    .filter(({ parentId }) => parentId === null)
    .map(({ id, name }): CategoryMetric => {
      const direct = row(id, name);
      const inside = categories
        .filter(({ parentId }) => parentId === id)
        .map((sub) => row(sub.id, sub.name))
        .filter(used)
        .sort(byDone);
      const rest = { ...direct, id: null, name: null };
      return {
        id,
        name,
        ...sum([direct, ...inside]),
        subcategories: inside.length > 0 && used(rest) ? [...inside, rest] : inside,
      };
    })
    .filter(used)
    .sort(byDone);
  const loose = { ...row(null, null), subcategories: [] };
  const all = used(loose) ? [...groups, loose] : groups;
  return { ...sum(all), categories: all };
}
