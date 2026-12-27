import type { Schemas } from '@marques/api-client';
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type MutationState,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { api, call } from '../../shared/api/api';
import type { Day } from '../../shared/lib/day';
import { download, fileName } from '../../shared/lib/download';
import { useToast } from '../../shared/ui/toasts';
import { deadlineOf, type Plan, type Task } from './plan';

export type ChecklistItem = Task['items'][number];
export type Project = Schemas['Project'];
export type Category = Schemas['Category'];
export type Scope = Schemas['EditTaskBody']['scope'];
export type TaskFields = Schemas['CreateTaskBody'];

/** Tudo de tarefas fica sob a mesma chave: uma mudança atualiza todas as telas. */
export const tasksKey = ['tasks'] as const;
const changeKey = ['task-change'] as const;
const at = (id: string) => ({ params: { path: { id } } });

export const useTasksBetween = (from: Day, to: Day) =>
  useQuery({
    queryKey: [...tasksKey, 'between', from, to],
    queryFn: () => call(api.GET('/api/v1/tasks', { params: { query: { from, to } } })),
  });

export const useUndatedTasks = () =>
  useQuery({
    queryKey: [...tasksKey, 'undated'],
    queryFn: () => call(api.GET('/api/v1/tasks/without-date')),
  });

export const useTrash = () =>
  useQuery({
    queryKey: [...tasksKey, 'trash'],
    queryFn: () => call(api.GET('/api/v1/tasks/trash')),
  });

export const useToday = () =>
  useQuery({
    queryKey: [...tasksKey, 'today'],
    queryFn: () => call(api.GET('/api/v1/today')),
    // À meia-noite o dia muda sem a pessoa fazer nada.
    refetchInterval: 60_000,
  });

export const useProjects = () =>
  useQuery({
    queryKey: [...tasksKey, 'projects'],
    queryFn: () => call(api.GET('/api/v1/projects')),
  });

export const useProject = (id: string) =>
  useQuery({
    queryKey: [...tasksKey, 'project', id],
    queryFn: () => call(api.GET('/api/v1/projects/{id}', at(id))),
  });

export const useCategories = () =>
  useQuery({
    queryKey: [...tasksKey, 'categories'],
    queryFn: () => call(api.GET('/api/v1/task-categories')),
  });

/** O nome de uma categoria ou subcategoria, inclusive das inativas. */
export const useCategoryName = (id: string | null) =>
  useCategories()
    .data?.flatMap((main) => [main, ...main.subcategories])
    .find((category) => category.id === id)?.name;

/** Para o que só aparece depois de salvo. */
function useSave<Input, Output>(save: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSettled: () => void client.invalidateQueries({ queryKey: tasksKey }),
  });
}

export const useCreateTask = () =>
  useSave((body: TaskFields) => call(api.POST('/api/v1/tasks', { body })));

export const useEditTask = () =>
  useSave(({ id, ...body }: Schemas['EditTaskBody'] & { id: string }) =>
    call(api.PUT('/api/v1/tasks/{id}', { ...at(id), body })),
  );

export const useDeleteTask = () =>
  useSave(({ id, scope }: { id: string; scope: Scope }) =>
    call(api.DELETE('/api/v1/tasks/{id}', { params: { path: { id }, query: { scope } } })),
  );

export const useRestoreTask = () =>
  useSave((id: string) => call(api.POST('/api/v1/tasks/{id}/restore', at(id))));

/** Vale também para uma falha que chega depois de a janela fechar. */
export function useCheckItem(taskId: string, onFail: (itemId: string, done: boolean) => void) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ itemId, done }: { itemId: string; done: boolean }) =>
      call(
        api.PATCH('/api/v1/tasks/{id}/items/{itemId}', {
          params: { path: { id: taskId, itemId } },
          body: { done },
        }),
      ),
    networkMode: 'always',
    onError: (error, { itemId, done }) => {
      onFail(itemId, done);
      toast('error', `O item não foi salvo. ${error.message}`);
    },
    onSettled: () => void client.invalidateQueries({ queryKey: tasksKey }),
  });
}

export function useExportChecklist() {
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id }: Task) =>
      call(api.GET('/api/v1/tasks/{id}/checklist', { ...at(id), parseAs: 'blob' })),
    networkMode: 'always',
    onSuccess: (file, { title }) => download(file, fileName(title, 'pdf')),
    onError: (error) => toast('error', `O PDF não foi criado. ${error.message}`),
  });
}

export const useSaveProject = () =>
  useSave(({ id, name }: { id?: string | undefined; name: string }) =>
    call(
      id
        ? api.PUT('/api/v1/projects/{id}', { ...at(id), body: { name } })
        : api.POST('/api/v1/projects', { body: { name } }),
    ),
  );

export const useDeleteProject = () =>
  useSave((id: string) => call(api.DELETE('/api/v1/projects/{id}', at(id))));

interface CategoryInput {
  id?: string | undefined;
  parentId?: string | undefined;
  name: string;
  /** Sem valor, o ícone não muda. */
  icon?: Category['icon'] | undefined;
}
export const useSaveCategory = () =>
  useSave(({ id, name, parentId, icon }: CategoryInput) =>
    call(
      id
        ? api.PUT('/api/v1/task-categories/{id}', {
            ...at(id),
            body: { name, ...(icon === undefined ? {} : { icon }) },
          })
        : api.POST('/api/v1/task-categories', {
            body: { name, parentId: parentId ?? null, icon: icon ?? null },
          }),
    ),
  );

export const useDeleteCategory = () =>
  useSave((id: string) => call(api.DELETE('/api/v1/task-categories/{id}', at(id))));

export const useSetCategoryActive = () =>
  useSave(({ id, active }: { id: string; active: boolean }) =>
    call(
      active
        ? api.POST('/api/v1/task-categories/{id}/activate', at(id))
        : api.POST('/api/v1/task-categories/{id}/deactivate', at(id)),
    ),
  );

/** Uma mudança que a tela mostra antes de a API responder. */
interface Change {
  task: Task;
  plan?: Plan;
  done?: boolean;
}

const send = ({ task: { id, version }, plan, done }: Change): Promise<Task> => {
  if (plan) {
    return call(api.PATCH('/api/v1/tasks/{id}/plan', { ...at(id), body: { ...plan, version } }));
  }
  return call(
    done
      ? api.POST('/api/v1/tasks/{id}/complete', at(id))
      : api.POST('/api/v1/tasks/{id}/reopen', at(id)),
  );
};

/** Mover e concluir valem na hora. Se a gravação falhar, a tarefa volta ao lugar. */
export function useChangeTask() {
  const client = useQueryClient();
  const toast = useToast();
  const { mutate } = useMutation({
    mutationKey: changeKey,
    mutationFn: send,
    // Sem internet, falha logo, em vez de esperar a conexão voltar.
    networkMode: 'always',
    onError: (error, { plan }) =>
      toast('error', `${plan ? 'A tarefa voltou ao lugar.' : 'Nada mudou.'} ${error.message}`),
    onSettled: (_task, error) => {
      const refreshed = client.invalidateQueries({ queryKey: tasksKey });
      // Até a lista nova chegar, a tela segue com a mudança. Na falha, a tarefa volta já.
      return error ? undefined : refreshed;
    },
  });
  return useMemo(
    () => ({
      move: (task: Task, plan: Plan) => mutate({ task, plan }),
      setDone: (task: Task, done: boolean) => mutate({ task, done }),
    }),
    [mutate],
  );
}

export type ShownTask = Task & { saving?: boolean; reverted?: boolean };

/** Sem prazo escolhido, ele acompanha o dia. Ao tirar o dia, o prazo que vinha dele fica. */
const replanned = (task: Task, plan: Plan): Partial<Task> => {
  const dueDate = plan.date === null ? deadlineOf(task) : task.dueDate;
  return { ...plan, dueDate, lateAt: dueDate === null ? null : task.lateAt };
};

const applied = ({ task, plan, done }: Change): ShownTask => ({
  ...task,
  ...(plan ? replanned(task, plan) : { completedAt: done ? new Date().toISOString() : null }),
  saving: true,
});

/** A lista da API com as mudanças que ainda estão sendo salvas. */
export function useShown(tasks: Task[], belongs: (task: Task) => boolean): ShownTask[] {
  const changes = useMutationState({
    filters: { mutationKey: changeKey },
    select: ({ state }) => state as MutationState<Task, Error, Change>,
  });
  // Só a última mudança de cada tarefa conta.
  const last = new Map(
    changes.flatMap(({ status, variables }) =>
      variables ? [[variables.task.id, { status, change: variables }] as const] : [],
    ),
  );
  const shown = tasks.map((task): ShownTask => {
    const found = last.get(task.id);
    if (found?.status === 'pending') return applied(found.change);
    return found?.status === 'error' && found.change.plan ? { ...task, reverted: true } : task;
  });
  const known = new Set(tasks.map(({ id }) => id));
  const arriving = [...last.values()]
    .filter(({ status, change }) => status === 'pending' && !known.has(change.task.id))
    .map(({ change }) => applied(change));
  return [...shown, ...arriving].filter(belongs);
}
