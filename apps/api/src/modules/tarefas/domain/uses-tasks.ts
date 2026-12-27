/** Sem escolha de módulos, a pessoa vê todos. */
export const usesTasks = (modules: readonly string[]): boolean =>
  modules.length === 0 || modules.includes('tarefas');
