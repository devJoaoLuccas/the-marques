import {
  faClock,
  faEllipsisVertical,
  faFolder,
  faPlus,
  faRepeat,
  faTag,
} from '@fortawesome/free-solid-svg-icons';
import { shortDay, type Day } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Icon } from '../../shared/ui/icon';
import { isLate, repeatName, SLOTS, slotName, inOrder } from './plan';
import { useTaskActions } from './task-actions-context';
import { useCategories, useProjects, type ShownTask } from './tasks';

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
  const category = useCategories()
    .data?.flatMap((main) => [main, ...main.subcategories])
    .find(({ id }) => id === task.categoryId);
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
          {project && (
            <span className="task-tag">
              <Icon icon={faFolder} />
              <span className="visually-hidden">Projeto: </span>
              {project.name}
            </span>
          )}
          {category && (
            <span className="task-tag">
              <Icon icon={faTag} />
              <span className="visually-hidden">Categoria: </span>
              {category.name}
            </span>
          )}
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

/** As tarefas de um dia, com um quadro para a manhã, a tarde e a noite. */
export function DayPeriodsList({ date, tasks }: { date: Day; tasks: ShownTask[] }) {
  const { create } = useTaskActions();
  const slots = SLOTS.map((slot) => ({
    slot,
    name: slotName(slot),
    mine: inOrder(tasks.filter((task) => task.period === slot)),
  }));
  return (
    <div className="day-periods">
      {slots
        .filter(({ slot, mine }) => slot !== null || mine.length > 0)
        .map(({ slot, name, mine }) => (
          <section key={slot} className={`day-period ${slot ? '' : 'is-all-day'}`.trim()}>
            <div className="section-head">
              <h3 className="body-strong">{name}</h3>
              <button
                type="button"
                className="icon-button"
                aria-label={`Adicionar em ${name}`}
                title={`Adicionar em ${name}`}
                onClick={() => create({ date, period: slot })}
              >
                <Icon icon={faPlus} />
              </button>
            </div>
            {mine.length > 0 ? <TaskList tasks={mine} /> : <p className="muted">Nada planejado.</p>}
          </section>
        ))}
    </div>
  );
}
