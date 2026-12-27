import { faEye, faPen, faTrash } from '@fortawesome/free-solid-svg-icons';
import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { useOnline } from '../../shared/lib/hooks';
import { ActionMenu } from '../../shared/ui/action-menu';
import type { Plan, Task } from './plan';
import { placeName } from './plan';
import { TaskActionsContext, type NewTaskAt, type TaskActions } from './task-actions-context';
import { useChangeTask } from './tasks';

// As janelas só são baixadas quando a pessoa abre a primeira.
const TaskForm = lazy(async () => ({ default: (await import('./task-form')).TaskForm }));
const TaskDetails = lazy(async () => ({ default: (await import('./task-details')).TaskDetails }));
const DeleteTask = lazy(async () => ({ default: (await import('./delete-task')).DeleteTask }));

type Open =
  | { kind: 'create'; at: NewTaskAt }
  | { kind: 'menu'; task: Task; anchor: HTMLElement }
  | { kind: 'details' | 'edit' | 'delete'; task: Task };

/** Deixa qualquer tela criar, mover, concluir e editar tarefas. */
export function TaskActionsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [said, setSaid] = useState('');
  const { move, setDone } = useChangeTask();
  const online = useOnline();
  const moved = useRef<string>(null);
  const actions = useMemo<TaskActions>(
    () => ({
      create: (at = {}) => setOpen({ kind: 'create', at }),
      open: (task, anchor) => setOpen({ kind: 'menu', task, anchor }),
      showDetails: (task) => setOpen({ kind: 'details', task }),
      move: (task: Task, plan: Plan) => {
        moved.current = task.id;
        setSaid(`${task.title}: ${placeName(plan)}.`);
        move(task, plan);
      },
      setDone,
      takesFocus: (id) => moved.current === id,
    }),
    [move, setDone],
  );
  const close = useCallback(() => setOpen(null), []);
  const show = (kind: 'details' | 'edit' | 'delete', task: Task) => () => setOpen({ kind, task });
  return (
    <TaskActionsContext value={actions}>
      {children}
      <p className="visually-hidden" role="status">
        {said}
      </p>
      {open?.kind === 'menu' && (
        <ActionMenu
          label={open.task.title}
          anchor={open.anchor}
          actions={[
            { icon: faEye, label: 'Ver detalhes', run: show('details', open.task) },
            { icon: faPen, label: 'Editar', run: show('edit', open.task) },
            {
              icon: faTrash,
              label: 'Excluir',
              danger: true,
              disabled: !online,
              run: show('delete', open.task),
            },
          ]}
          onClose={close}
        />
      )}
      <Suspense>
        {open?.kind === 'create' && <TaskForm at={open.at} onClose={close} />}
        {open?.kind === 'edit' && <TaskForm task={open.task} onClose={close} />}
        {open?.kind === 'details' && <TaskDetails task={open.task} onClose={close} />}
        {open?.kind === 'delete' && <DeleteTask task={open.task} onClose={close} />}
      </Suspense>
    </TaskActionsContext>
  );
}
