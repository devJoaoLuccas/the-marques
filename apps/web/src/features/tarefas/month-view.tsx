import { faClock, faFlag } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import {
  dayAndMonth,
  dayNumber,
  longDay,
  monthName,
  monthWeeks,
  shortWeekday,
  stepDay,
  type Day,
} from '../../shared/lib/day';
import { useNow } from '../../shared/lib/hooks';
import { Icon } from '../../shared/ui/icon';
import { LoadingList } from '../../shared/ui/loading';
import { LoadError } from '../../shared/ui/screen';
import { Board, useDragTask, useDropPlace } from './board';
import { flaggedDay, inOrder, isInCalendar, isLate } from './plan';
import { useTaskActions } from './task-actions-context';
import { DayPeriodsList, TaskList } from './task-card';
import { useShown, useTasksBetween, type ShownTask } from './tasks';

const SHOWN = 2;

interface Props {
  day: Day;
  today: Day;
  onSelect: (day: Day) => void;
}

export function MonthView({ day, today, onSelect }: Props) {
  const weeks = monthWeeks(day);
  const [from = day, to = day] = [weeks[0]?.[0], weeks.at(-1)?.[6]];
  const query = useTasksBetween(from, to);
  const tasks = useShown(query.data ?? [], isInCalendar(from, to));
  const dueOn = (date: Day) => tasks.filter((task) => flaggedDay(task) === date);
  const table = useRef<HTMLTableElement>(null);
  const keepFocus = useRef(false);
  const ready = query.data !== undefined;
  useEffect(() => {
    if (!keepFocus.current || !ready) return;
    keepFocus.current = false;
    table.current?.querySelector<HTMLElement>('.is-selected .cal-day')?.focus();
  }, [day, ready]);
  const walk = (event: KeyboardEvent) => {
    const next = stepDay(day, event.key);
    if (!next || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    keepFocus.current = true;
    onSelect(next);
  };
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando o mês" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const due = dueOn(day);
  return (
    <Board>
      <table className="cal" ref={table} onKeyDown={walk}>
        <caption className="visually-hidden">{monthName(day)}</caption>
        <thead>
          <tr>
            {weeks[0]?.map((date) => (
              <th key={date} scope="col">
                {shortWeekday(date)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => (
                <MonthDay
                  key={date}
                  date={date}
                  today={date === today}
                  selected={date === day}
                  out={date.slice(0, 7) !== day.slice(0, 7)}
                  tasks={inOrder(tasks.filter((task) => task.date === date))}
                  due={dueOn(date)}
                  onSelect={() => onSelect(date)}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <section className="section cal-side">
        <h2 className="title-section">{longDay(day)}</h2>
        {due.length > 0 && (
          <section className="stack">
            <h3 className="body-strong due-title">
              <Icon icon={faFlag} />
              {dueText(day, today)}
            </h3>
            <TaskList tasks={due} withDate />
          </section>
        )}
        <DayPeriodsList date={day} tasks={tasks.filter((task) => task.date === day)} />
      </section>
    </Board>
  );
}

const dueText = (day: Day, today: Day) => {
  if (day === today) return 'Vence hoje';
  return day < today ? 'Venceu neste dia' : 'Vence neste dia';
};

interface DayProps {
  date: Day;
  today: boolean;
  selected: boolean;
  out: boolean;
  tasks: ShownTask[];
  /** As que só têm o prazo neste dia. */
  due: ShownTask[];
  onSelect: () => void;
}

const countText = (count: number, name: string) =>
  count === 0 ? '' : `, ${count} ${name}${count === 1 ? '' : 's'}`;

function MonthDay({ date, today, selected, out, tasks, due, onSelect }: DayProps) {
  const { ref, target } = useDropPlace({ date });
  const state = [out && 'is-out', today && 'is-today', selected && 'is-selected', target];
  const events = [
    // Os prazos vêm antes, para não sumirem em um dia cheio.
    ...due.map((task) => ({ task, Event: MonthDeadline })),
    ...tasks.map((task) => ({ task, Event: MonthTask })),
  ];
  const rest = events.length - SHOWN;
  return (
    <td ref={ref} className={state.filter(Boolean).join(' ')} onClick={onSelect}>
      <button
        type="button"
        className="cal-day"
        aria-pressed={selected}
        aria-current={today ? 'date' : undefined}
        aria-label={[
          dayAndMonth(date),
          today ? ', hoje' : '',
          countText(tasks.length, 'tarefa'),
          countText(due.length, 'prazo'),
        ].join('')}
        // As setas andam entre os dias: o Tab passa pelo calendário em um passo só.
        tabIndex={selected ? 0 : -1}
      >
        <span>{dayNumber(date)}</span>
      </button>
      {/* O botão do dia já diz quantas são, e a lista abaixo mostra cada uma. */}
      {events.length > 0 && (
        <div className="cal-events" aria-hidden="true">
          {events.slice(0, SHOWN).map(({ task, Event }) => (
            <Event key={task.id} task={task} />
          ))}
          {rest > 0 && <span className="cal-more">mais {rest}</span>}
        </div>
      )}
    </td>
  );
}

function MonthTask({ task }: { task: ShownTask }) {
  const { open } = useTaskActions();
  const { ref, listeners, lifted } = useDragTask(task);
  const late = isLate(task, useNow());
  const state = [lifted, task.completedAt && 'is-done', late && 'is-late'];
  return (
    <span
      ref={ref}
      className={['cal-event', ...state].filter(Boolean).join(' ')}
      title={task.title}
      {...listeners}
      // Atalho do mouse, que também escolhe o dia. No teclado, a lista do dia faz o mesmo.
      onClick={({ currentTarget }) => {
        if (!task.saving) open(task, currentTarget);
      }}
    >
      {late && <Icon icon={faClock} />}
      <span className="title">{task.title}</span>
    </span>
  );
}

function MonthDeadline({ task }: { task: ShownTask }) {
  const { showDetails } = useTaskActions();
  const late = isLate(task, useNow());
  return (
    <span
      className={`cal-event is-due ${late ? 'is-late' : ''}`.trim()}
      title={`Prazo: ${task.title}`}
      onClick={() => {
        if (!task.saving) showDetails(task);
      }}
    >
      <Icon icon={faFlag} />
      <span className="title">{task.title}</span>
    </span>
  );
}
