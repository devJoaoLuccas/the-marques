import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useSearchParams } from 'react-router';
import { isDay, todayIn, type Day } from '../../shared/lib/day';
import { useNow } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { useMe } from '../contas/session';
import { MonthView } from './month-view';
import { PeriodPicker } from './period-picker';
import { useTaskActions } from './task-actions-context';
import { TasksModule } from './tasks-module';
import { TrashView } from './trash-view';
import { WeekView } from './week-view';

const VIEWS = [
  ['semana', 'Semana'],
  ['mes', 'Mês'],
] as const;

export const TasksPage = () => (
  <TasksModule title="Tarefas">
    <Tasks />
  </TasksModule>
);

/** A visão e o dia ficam no endereço: recarregar ou voltar mantém a pessoa no mesmo lugar. */
function Tasks() {
  const { timezone } = useMe();
  const { create } = useTaskActions();
  const today = todayIn(timezone, useNow());
  const [params, setParams] = useSearchParams();
  const view = params.get('ver') ?? 'semana';
  const asked = params.get('dia');
  const day = isDay(asked) ? asked : today;
  const go = (ver: string, dia: Day = day) =>
    setParams(dia === today ? { ver } : { ver, dia }, { replace: ver === view });
  const month = view === 'mes';
  const dated = view !== 'lixeira';
  return (
    <>
      <div className="toolbar">
        <div>
          {dated && (
            <PeriodPicker
              unit={month ? 'mes' : 'semana'}
              day={day}
              today={today}
              onGo={(to) => go(view, to)}
            />
          )}
        </div>
        <div>
          <div className="button-group" role="group" aria-label="Visão">
            {VIEWS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="button"
                aria-pressed={view === value}
                onClick={() => go(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Lixeira"
            title="Lixeira"
            aria-pressed={view === 'lixeira'}
            onClick={() => go('lixeira')}
          >
            <Icon icon={faTrash} />
          </button>
          <Button
            icon={faPlus}
            kind="primary"
            className="toolbar-add"
            onClick={() => create(month ? { date: day } : {})}
          >
            Nova tarefa
          </Button>
        </div>
      </div>
      {month && <MonthView day={day} today={today} onSelect={(to) => go(view, to)} />}
      {view === 'lixeira' && <TrashView />}
      {dated && !month && <WeekView day={day} today={today} />}
    </>
  );
}
