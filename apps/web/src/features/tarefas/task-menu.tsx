import {
  faCalendarPlus,
  faCheck,
  faPen,
  faRightLeft,
  faRotateLeft,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { addDays, shortDay, todayIn, type Day } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { useMe } from '../contas/session';
import { placeName, planAt, SLOTS, slotName, type Plan, type Task } from './plan';
import { useTaskActions } from './task-actions-context';

interface Props {
  task: Task;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Tudo o que dá para fazer com uma tarefa, sem precisar arrastar. */
export function TaskMenu({ task, onEdit, onDelete, onClose }: Props) {
  const { timezone } = useMe();
  const online = useOnline();
  const { move, setDone } = useTaskActions();
  const today = todayIn(timezone, useNow());
  const days: [string, Day | null][] = [
    ['Hoje', today],
    ['Amanhã', addDays(today, 1)],
    ...[2, 3].map((n): [string, Day] => [shortDay(addDays(today, n)), addDays(today, n)]),
    ['Sem dia', null],
  ];
  const run = (action: () => void) => {
    onClose();
    action();
  };
  const go = (plan: Plan) => run(() => move(task, plan));
  return (
    <Dialog icon={faRightLeft} title={task.title} onClose={onClose}>
      <p className="muted">Está em: {placeName(task)}</p>
      <fieldset className="choices" disabled={!online}>
        <legend>Mover para o dia</legend>
        <div>
          {days.map(([label, date]) => (
            <button
              key={label}
              type="button"
              className="button button-secondary"
              aria-pressed={task.date === date}
              onClick={() => (task.date === date ? onClose() : go(planAt(task, date, task.period)))}
            >
              {label}
            </button>
          ))}
          <Button icon={faCalendarPlus} onClick={onEdit}>
            Outro dia
          </Button>
        </div>
      </fieldset>
      {task.date && (
        <fieldset className="choices" disabled={!online}>
          <legend>Mover para o período</legend>
          <div>
            {SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                className="button button-secondary"
                aria-pressed={task.period === slot}
                onClick={() =>
                  task.period === slot ? onClose() : go(planAt(task, task.date, slot))
                }
              >
                {slotName(slot)}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="dialog-actions">
        <Button icon={faTrash} kind="danger" disabled={!online} onClick={onDelete}>
          Excluir
        </Button>
        <Button icon={faPen} onClick={onEdit}>
          Editar
        </Button>
        <Button
          icon={task.completedAt ? faRotateLeft : faCheck}
          kind={task.completedAt ? 'secondary' : 'success'}
          disabled={!online}
          onClick={() => run(() => setDone(task, !task.completedAt))}
        >
          {task.completedAt ? 'Reabrir' : 'Concluir'}
        </Button>
      </div>
    </Dialog>
  );
}
