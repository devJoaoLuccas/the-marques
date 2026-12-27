import { createContext, use } from 'react';
import type { Plan, Task } from './plan';

export interface NewTaskAt extends Partial<Plan> {
  projectId?: string;
}

export interface TaskActions {
  create: (at?: NewTaskAt) => void;
  /** Abre as opções da tarefa junto do que foi clicado: ver detalhes, editar e excluir. */
  open: (task: Task, anchor: HTMLElement) => void;
  showDetails: (task: Task) => void;
  move: (task: Task, plan: Plan) => void;
  setDone: (task: Task, done: boolean) => void;
  /** Verdadeiro para a tarefa que acabou de mudar de lugar: o foco vai junto com ela. */
  takesFocus: (id: string) => boolean;
}

export const TaskActionsContext = createContext<TaskActions | null>(null);

export function useTaskActions(): TaskActions {
  const actions = use(TaskActionsContext);
  if (!actions) throw new Error('Ações de tarefa fora do app.');
  return actions;
}
