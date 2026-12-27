import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { faClock, faFlag } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { numericDay, type Day } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Icon } from '../../shared/ui/icon';
import { flaggedDay, isLate, planAt, stepPlan, type Slot } from './plan';
import { useTaskActions } from './task-actions-context';
import type { ShownTask } from './tasks';

/** Onde uma tarefa pode ser solta. Sem `slot`, ela mantém o período que tinha. */
export interface Place {
  date: Day | null;
  slot?: Slot;
}

/** Área em que as tarefas podem ser arrastadas. Para o teclado há Shift + setas. */
export function Board({ children }: { children: ReactNode }) {
  const { move } = useTaskActions();
  const [lifted, setLifted] = useState<ShownTask>();
  const sensors = useSensors(
    // Um clique abre a tarefa: só vira arraste depois de andar um pouco.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // No toque, segurar começa o arraste, e deslizar continua rolando a tela.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{
        screenReaderInstructions: { draggable: '' },
        announcements: {
          onDragStart: () => undefined,
          onDragOver: () => undefined,
          onDragEnd: () => undefined,
          onDragCancel: () => undefined,
        },
      }}
      onDragStart={({ active }) => setLifted(active.data.current as ShownTask)}
      onDragCancel={() => setLifted(undefined)}
      onDragEnd={({ over }) => {
        setLifted(undefined);
        const place = over?.data.current as Place | undefined;
        if (!lifted || !place) return;
        const slot = place.slot === undefined ? lifted.period : place.slot;
        if (lifted.date === place.date && (place.date === null || lifted.period === slot)) return;
        move(lifted, planAt(lifted, place.date, slot));
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {lifted && <div className="task-mini is-dragging">{lifted.title}</div>}
      </DragOverlay>
    </DndContext>
  );
}

export function useDropPlace(place: Place) {
  const id = `${place.date ?? 'sem-dia'}|${String(place.slot)}`;
  const { setNodeRef, isOver } = useDroppable({ id, data: place });
  return { ref: setNodeRef, target: isOver ? 'is-target' : '' };
}

export function useDragTask(task: ShownTask) {
  const online = useOnline();
  const disabled = !online || task.saving === true;
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id, data: task, disabled });
  return { ref: setNodeRef, listeners, lifted: isDragging ? 'is-lifted' : '', disabled };
}

export function TaskMini({ task }: { task: ShownTask }) {
  const { open, move, takesFocus } = useTaskActions();
  const { ref, listeners, lifted, disabled } = useDragTask(task);
  const button = useRef<HTMLButtonElement>(null);
  const late = isLate(task, useNow());
  const deadline = flaggedDay(task);
  useEffect(() => {
    // Ao mudar de lugar, o botão é outro: sem isto o teclado perderia a tarefa.
    if (takesFocus(task.id) && document.activeElement === document.body) button.current?.focus();
  }, [takesFocus, task.id]);
  const step = (event: KeyboardEvent) => {
    if (!event.shiftKey || !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const plan = stepPlan(task, event.key);
    if (plan && !disabled) move(task, plan);
  };
  const state = [
    lifted,
    task.completedAt && 'is-done',
    late && 'is-late',
    task.reverted && 'is-reverted',
  ];
  return (
    <button
      type="button"
      ref={(node) => {
        button.current = node;
        ref(node);
      }}
      className={['task-mini', ...state].filter(Boolean).join(' ')}
      {...listeners}
      onKeyDown={step}
      aria-haspopup="menu"
      onClick={({ currentTarget }) => {
        if (!task.saving) open(task, currentTarget);
      }}
    >
      {task.time && <span className="value">{task.time}</span>}
      {task.title}
      {task.completedAt && <span className="visually-hidden">, concluída</span>}
      {late && (
        <small>
          <Icon icon={faClock} />
          Atrasada
        </small>
      )}
      {deadline && (
        <small className={late ? undefined : 'is-due'}>
          <Icon icon={faFlag} />
          Prazo {numericDay(deadline)}
        </small>
      )}
    </button>
  );
}

/** O aviso no dia do prazo. A tarefa fica no dia planejado: daqui ela só abre, sem arrastar. */
export function DeadlineFlag({ task }: { task: ShownTask }) {
  const { showDetails } = useTaskActions();
  const late = isLate(task, useNow());
  return (
    <button
      type="button"
      className={`deadline ${late ? 'is-late' : ''}`.trim()}
      title={task.title}
      onClick={() => {
        if (!task.saving) showDetails(task);
      }}
    >
      <Icon icon={faFlag} />
      <span className="visually-hidden">{late ? 'Prazo vencido: ' : 'Prazo: '}</span>
      <span className="title">{task.title}</span>
    </button>
  );
}
