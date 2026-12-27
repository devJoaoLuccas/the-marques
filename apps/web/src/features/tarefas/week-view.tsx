import { Fragment, useEffect, useRef } from 'react';
import { dayNumber, longDay, shortWeekday, weekOf, type Day } from '../../shared/lib/day';
import { LoadError } from '../../shared/ui/screen';
import { LoadingList } from '../../shared/ui/loading';
import { Board, DeadlineFlag, TaskMini, useDropPlace } from './board';
import { flaggedDay, inOrder, isInCalendar, SLOTS, slotName, type Slot } from './plan';
import { useTaskActions } from './task-actions-context';
import { useShown, useTasksBetween, useUndatedTasks, type ShownTask } from './tasks';

/** Largura da coluna dos períodos, que fica parada enquanto os dias rolam. */
const LABELS = 72;

export function WeekView({ day, today }: { day: Day; today: Day }) {
  const days = weekOf(day);
  const [from = day, to = day] = [days[0], days[6]];
  const query = useTasksBetween(from, to);
  const tasks = useShown(query.data ?? [], isInCalendar(from, to));
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando a semana" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  return (
    <Board>
      <WeekGrid days={days} today={today} tasks={tasks} />
      <Undated />
      <p className="muted">
        Clique em uma tarefa para ver as opções, ou arraste para mudar o dia e o período. No
        teclado, use Enter ou Shift e as setas.
      </p>
    </Board>
  );
}

interface GridProps {
  days: Day[];
  today: Day;
  tasks: ShownTask[];
}

function WeekGrid({ days, today, tasks }: GridProps) {
  const grid = useRef<HTMLDivElement>(null);
  const first = days[0];
  const deadlines = days.map((day) => tasks.filter((task) => flaggedDay(task) === day));
  useEffect(() => {
    // Em tela estreita cabem poucos dias: começa mostrando hoje.
    const current = grid.current?.querySelector<HTMLElement>('.is-today');
    if (grid.current && current) grid.current.scrollLeft = current.offsetLeft - LABELS;
  }, [first]);
  return (
    <div className="week" ref={grid} role="region" aria-label="Semana" tabIndex={0}>
      <span />
      {days.map((day) => (
        <div
          key={day}
          className={`week-day ${day === today ? 'is-today' : ''}`.trim()}
          aria-current={day === today ? 'date' : undefined}
        >
          {shortWeekday(day)}
          <b>{dayNumber(day)}</b>
        </div>
      ))}
      {deadlines.some((due) => due.length > 0) && (
        <>
          <span className="week-period">Prazos</span>
          {days.map((day, i) => (
            <div
              key={day}
              className="week-deadlines"
              role="group"
              aria-label={`${longDay(day)}, prazos`}
            >
              {deadlines[i]?.map((task) => (
                <DeadlineFlag key={task.id} task={task} />
              ))}
            </div>
          ))}
        </>
      )}
      {SLOTS.map((slot) => (
        <Fragment key={slot}>
          <span className="week-period">{slotName(slot)}</span>
          {days.map((day) => (
            <WeekSlot
              key={day}
              day={day}
              slot={slot}
              tasks={inOrder(tasks.filter((t) => t.date === day && t.period === slot))}
            />
          ))}
        </Fragment>
      ))}
    </div>
  );
}

function WeekSlot({ day, slot, tasks }: { day: Day; slot: Slot; tasks: ShownTask[] }) {
  const { create } = useTaskActions();
  const { ref, target } = useDropPlace({ date: day, slot });
  return (
    <div
      ref={ref}
      className={`week-slot ${target}`.trim()}
      role="group"
      aria-label={`${longDay(day)}, ${slotName(slot).toLowerCase()}`}
      // Atalho do mouse. No teclado, o botão Nova tarefa faz o mesmo.
      onClick={(event) => {
        if (event.target === event.currentTarget) create({ date: day, period: slot });
      }}
    >
      {tasks.map((task) => (
        <TaskMini key={task.id} task={task} />
      ))}
    </div>
  );
}

function Undated() {
  const { data = [] } = useUndatedTasks();
  const tasks = useShown(data, ({ date }) => date === null);
  const { ref, target } = useDropPlace({ date: null });
  return (
    <section className="section">
      <h2 className="title-section">Sem dia</h2>
      <div ref={ref} className={`undated ${target}`.trim()}>
        {tasks.length > 0 ? (
          tasks.map((task) => <TaskMini key={task.id} task={task} />)
        ) : (
          <p className="muted">O que você ainda não planejou fica aqui.</p>
        )}
      </div>
    </section>
  );
}
