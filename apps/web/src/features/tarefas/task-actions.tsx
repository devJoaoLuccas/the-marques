import { lazy, Suspense, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Plan, Task } from './plan';
import { placeName } from './plan';
import { TaskActionsContext, type NewTaskAt, type TaskActions } from './task-actions-context';
import { useChangeTask } from './tasks';

// As janelas só são baixadas quando a pessoa abre a primeira.
const TaskForm = lazy(async () => ({ default: (await import('./task-form')).TaskForm }));
const TaskMenu = lazy(async () => ({ default: (await import('./task-menu')).TaskMenu }));
const DeleteTask = lazy(async () => ({ default: (await import('./delete-task')).DeleteTask }));

type Open = { kind: 'create'; at: NewTaskAt } | { kind: 'menu' | 'edit' | 'delete'; task: Task };

/** Deixa qualquer tela criar, mover, concluir e editar tarefas. */
export function TaskActionsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [said, setSaid] = useState('');
  const { move, setDone } = useChangeTask();
  const moved = useRef<string>(null);
  const actions = useMemo<TaskActions>(
    () => ({
      create: (at = {}) => setOpen({ kind: 'create', at }),
      open: (task) => setOpen({ kind: 'menu', task }),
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
  const close = () => setOpen(null);
  return (
    <TaskActionsContext value={actions}>
      {children}
      <p className="visually-hidden" role="status">
        {said}
      </p>
      <Suspense>
        {open?.kind === 'create' && <TaskForm at={open.at} onClose={close} />}
        {open?.kind === 'edit' && <TaskForm task={open.task} onClose={close} />}
        {open?.kind === 'menu' && (
          <TaskMenu
            task={open.task}
            onEdit={() => setOpen({ kind: 'edit', task: open.task })}
            onDelete={() => setOpen({ kind: 'delete', task: open.task })}
            onClose={close}
          />
        )}
        {open?.kind === 'delete' && <DeleteTask task={open.task} onClose={close} />}
      </Suspense>
    </TaskActionsContext>
  );
}
