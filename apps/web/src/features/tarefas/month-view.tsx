import { faClock } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import {
  addDays,
  addMonths,
  dayAndMonth,
  dayNumber,
  longDay,
  monthName,
  monthWeeks,
  shortWeekday,
  type Day,
} from '../../shared/lib/day';
import { useNow } from '../../shared/lib/hooks';
import { Icon } from '../../shared/ui/icon';
import { LoadingList } from '../../shared/ui/loading';
import { LoadError } from '../../shared/ui/screen';
import { Board, useDragTask, useDropPlace } from './board';
import { inOrder, isLate } from './plan';
import { DayPeriodsList } from './task-card';
import { useShown, useTasksBetween, type ShownTask } from './tasks';

const SHOWN = 2;
const STEPS: Record<string, (day: Day) => Day> = {
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  ArrowDown: (day) => addDays(day, 7),
  PageUp: (day) => addMonths(day, -1),
  PageDown: (day) => addMonths(day, 1),
};

interface Props {
  day: Day;
  today: Day;
  onSelect: (day: Day) => void;
}

export function MonthView({ day, today, onSelect }: Props) {
  const weeks = monthWeeks(day);
  const [from = day, to = day] = [weeks[0]?.[0], weeks.at(-1)?.[6]];
  const query = useTasksBetween(from, to);
  const tasks = useShown(
    query.data ?? [],
    ({ date }) => date !== null && date >= from && date <= to,
  );
  const table = useRef<HTMLTableElement>(null);
  const keepFocus = useRef(false);
  const ready = query.data !== undefined;
  useEffect(() => {
    if (!keepFocus.current || !ready) return;
    keepFocus.current = false;
    table.current?.querySelector<HTMLElement>('.is-selected .cal-day')?.focus();
  }, [day, ready]);
  const walk = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    keepFocus.current = true;
    onSelect(step(day));
  };
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando o mês" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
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
                  onSelect={() => onSelect(date)}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <section className="section cal-side">
        <h2 className="title-section">{longDay(day)}</h2>
        <DayPeriodsList tasks={tasks.filter((task) => task.date === day)} />
      </section>
    </Board>
  );
}

interface DayProps {
  date: Day;
  today: boolean;
  selected: boolean;
  out: boolean;
  tasks: ShownTask[];
  onSelect: () => void;
}

const countText = (count: number) => (count === 1 ? ', 1 tarefa' : `, ${count} tarefas`);

function MonthDay({ date, today, selected, out, tasks, onSelect }: DayProps) {
  const { ref, target } = useDropPlace({ date });
  const state = [out && 'is-out', today && 'is-today', selected && 'is-selected', target];
  const rest = tasks.length - SHOWN;
  return (
    <td ref={ref} className={state.filter(Boolean).join(' ')} onClick={onSelect}>
      <button
        type="button"
        className="cal-day"
        aria-pressed={selected}
        aria-current={today ? 'date' : undefined}
        aria-label={`${dayAndMonth(date)}${today ? ', hoje' : ''}${
          tasks.length > 0 ? countText(tasks.length) : ''
        }`}
        // As setas andam entre os dias: o Tab passa pelo calendário em um passo só.
        tabIndex={selected ? 0 : -1}
      >
        <span>{dayNumber(date)}</span>
      </button>
      {/* O botão do dia já diz quantas são, e a lista abaixo mostra cada uma. */}
      {tasks.length > 0 && (
        <div className="cal-events" aria-hidden="true">
          {tasks.slice(0, SHOWN).map((task) => (
            <MonthTask key={task.id} task={task} />
          ))}
          {rest > 0 && <span className="cal-more">mais {rest}</span>}
        </div>
      )}
    </td>
  );
}

function MonthTask({ task }: { task: ShownTask }) {
  const { ref, listeners, lifted } = useDragTask(task);
  const late = isLate(task, useNow());
  const state = [lifted, task.completedAt && 'is-done', late && 'is-late'];
  return (
    <span
      ref={ref}
      className={['cal-event', ...state].filter(Boolean).join(' ')}
      title={task.title}
      {...listeners}
    >
      {late && <Icon icon={faClock} />}
      <span className="title">{task.title}</span>
    </span>
  );
}
