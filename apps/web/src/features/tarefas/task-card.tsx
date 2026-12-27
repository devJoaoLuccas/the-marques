import {
  faClock,
  faEllipsisVertical,
  faFlag,
  faFolder,
  faListUl,
  faPlus,
  faRepeat,
  faTag,
} from '@fortawesome/free-solid-svg-icons';
import { useRef } from 'react';
import { shortDay, type Day } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Icon } from '../../shared/ui/icon';
import { checkedText } from './checklist';
import { dueText, isLate, repeatName, SLOTS, slotName, inOrder } from './plan';
import { useTaskActions } from './task-actions-context';
import { useCategoryName, useProjects, type ShownTask } from './tasks';

interface Props {
  task: ShownTask;
  /** Mostra o dia, em listas que juntam vários. */
  withDate?: boolean;
  /** Conta os dias até o prazo a partir de hoje, em vez de mostrar a data dele. */
  dueFrom?: Day | undefined;
}

export function TaskCard({ task, withDate = false, dueFrom }: Props) {
  const { open, setDone } = useTaskActions();
  const online = useOnline();
  const late = isLate(task, useNow());
  const project = useProjects().data?.find(({ id }) => id === task.projectId);
  const category = useCategoryName(task.categoryId);
  const options = useRef<HTMLButtonElement>(null);
  const showOptions = () => {
    if (options.current && !task.saving) open(task, options.current);
  };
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
      {/* Atalho do mouse e do toque. No teclado, o botão das opções faz o mesmo. */}
      <div className="task-body" onClick={showOptions}>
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
          {task.dueDate && (
            <span className={`task-tag ${dueFrom ? 'is-due' : ''}`.trim()}>
              <Icon icon={faFlag} />
              {dueFrom ? dueText(dueFrom, task.dueDate) : `Prazo: ${shortDay(task.dueDate)}`}
            </span>
          )}
          {task.items.length > 0 && (
            <span className="task-tag">
              <Icon icon={faListUl} />
              <span className="visually-hidden">Lista: </span>
              {checkedText(task.items)}
            </span>
          )}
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
              {category}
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
        ref={options}
        type="button"
        className="icon-button"
        aria-label={`Opções de ${task.title}`}
        aria-haspopup="menu"
        onClick={showOptions}
      >
        <Icon icon={faEllipsisVertical} />
      </button>
    </li>
  );
}

export const TaskList = ({ tasks, ...shown }: { tasks: ShownTask[] } & Omit<Props, 'task'>) => (
  <ul className="stack">
    {tasks.map((task) => (
      <TaskCard key={task.id} task={task} {...shown} />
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
