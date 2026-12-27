export interface TaskCount {
  done: number;
  total: number;
}

/** Arredonda para baixo: 100% só quando não falta nada (TAR-06). */
export const progressOf = ({ done, total }: TaskCount): number =>
  total === 0 ? 0 : Math.floor((done * 100) / total);
