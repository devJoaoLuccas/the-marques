import { faClock, faEllipsisVertical, faRepeat } from '@fortawesome/free-solid-svg-icons';
import { shortDay } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Icon } from '../../shared/ui/icon';
import { isLate, repeatName, SLOTS, slotName, inOrder, type Slot } from './plan';
import { useTaskActions } from './task-actions-context';
import { useProjects, type ShownTask } from './tasks';

interface Props {
  task: ShownTask;
  /** Mostra o dia, em listas que juntam vários. */
  withDate?: boolean;
}

export function TaskCard({ task, withDate = false }: Props) {
  const { open, setDone } = useTaskActions();
  const online = useOnline();
  const late = isLate(task, useNow());
  const project = useProjects().data?.find(({ id }) => id === task.projectId);
  const state = [task.completedAt && 'is-done', late && 'is-late', task.reverted && 'is-reverted'];
  return (
    <li className={['task', ...state].filter(Boolean).join(' ')}>
      <label className="check">
        <input
          type="checkbox"
          checked={Boolean(task.completedAt)}
          disabled={!online}
          onChange={(e) => {
            if (!task.saving) setDone(task, e.target.checked);
          }}
        />
        <span className="visually-hidden">Concluir {task.title}</span>
      </label>
      <div className="task-body">
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          {late && (
            <span className="badge is-robin">
              <Icon icon={faClock} />
              Atrasada
            </span>
          )}
          {withDate && task.date && <span>{shortDay(task.date)}</span>}
          {task.time && <span className="value">{task.time}</span>}
          {project && <span>{project.name}</span>}
          {task.repeat && (
            <span className="badge">
              <Icon icon={faRepeat} />
              {repeatName(task.repeat)}
            </span>
          )}
        </span>
      </div>
      <button
        type="button"
        className="icon-button"
        aria-label={`Mover ou editar ${task.title}`}
        onClick={() => {
          if (!task.saving) open(task);
        }}
      >
        <Icon icon={faEllipsisVertical} />
      </button>
    </li>
  );
}

export const TaskList = ({ tasks, withDate }: { tasks: ShownTask[]; withDate?: boolean }) => (
  <ul className="stack">
    {tasks.map((task) => (
      <TaskCard key={task.id} task={task} withDate={withDate ?? false} />
    ))}
  </ul>
);

const visible = (slot: Slot, tasks: ShownTask[]) => slot !== null || tasks.length > 0;

/** As tarefas de um dia, separadas em manhã, tarde e noite. */
export function DayPeriodsList({ tasks }: { tasks: ShownTask[] }) {
  return SLOTS.map((slot) => ({
    slot,
    mine: inOrder(tasks.filter((task) => task.period === slot)),
  }))
    .filter(({ slot, mine }) => visible(slot, mine))
    .map(({ slot, mine }) => (
      <section key={slot} className="section">
        <h3 className="body-strong">{slotName(slot)}</h3>
        {mine.length > 0 ? <TaskList tasks={mine} /> : <p className="muted">Nada planejado.</p>}
      </section>
    ));
}
