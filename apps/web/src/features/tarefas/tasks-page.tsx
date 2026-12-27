import { faChevronLeft, faChevronRight, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useSearchParams } from 'react-router';
import {
  addDays,
  addMonths,
  isDay,
  monthName,
  rangeName,
  todayIn,
  weekOf,
  type Day,
} from '../../shared/lib/day';
import { useNow } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { useMe } from '../contas/session';
import { ModulePage } from '../modulos/module-page';
import { MODULES } from '../modulos/modules';
import { MonthView } from './month-view';
import { ProjectsView, ProjectView } from './projects-view';
import { useTaskActions } from './task-actions-context';
import { TrashView } from './trash-view';
import { WeekView } from './week-view';

const VIEWS = [
  ['semana', 'Semana'],
  ['mes', 'Mês'],
  ['projetos', 'Projetos'],
] as const;

const module = MODULES.find(({ id }) => id === 'tarefas');

export function TasksPage() {
  if (!module) throw new Error('Falta o módulo de tarefas.');
  return (
    <ModulePage module={module}>
      <Tasks />
    </ModulePage>
  );
}

/** A visão e o dia ficam no endereço: recarregar ou voltar mantém a pessoa no mesmo lugar. */
function Tasks() {
  const { timezone } = useMe();
  const { create } = useTaskActions();
  const today = todayIn(timezone, useNow());
  const [params, setParams] = useSearchParams();
  const view = params.get('ver') ?? 'semana';
  const asked = params.get('dia');
  const day = isDay(asked) ? asked : today;
  const project = params.get('projeto');
  const go = (ver: string, dia: Day = day) =>
    setParams(dia === today ? { ver } : { ver, dia }, { replace: ver === view });
  const dated = view !== 'projetos' && view !== 'lixeira';
  return (
    <>
      <div className="toolbar">
        <div>
          {dated && (
            <PeriodPicker view={view} day={day} today={today} onGo={(to) => go(view, to)} />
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
            onClick={() =>
              create(view === 'mes' ? { date: day } : project ? { projectId: project } : {})
            }
          >
            Nova tarefa
          </Button>
        </div>
      </div>
      {view === 'mes' && <MonthView day={day} today={today} onSelect={(to) => go(view, to)} />}
      {view === 'projetos' && (project ? <ProjectView id={project} /> : <ProjectsView />)}
      {view === 'lixeira' && <TrashView />}
      {dated && view !== 'mes' && <WeekView day={day} today={today} />}
    </>
  );
}

interface PickerProps {
  view: string;
  day: Day;
  today: Day;
  onGo: (day: Day) => void;
}

function PeriodPicker({ view, day, today, onGo }: PickerProps) {
  const month = view === 'mes';
  const [from = day, to = day] = [weekOf(day)[0], weekOf(day)[6]];
  const step = (by: number) => onGo(month ? addMonths(day, by) : addDays(day, 7 * by));
  const [previous, next] = month
    ? ['Mês anterior', 'Próximo mês']
    : ['Semana anterior', 'Próxima semana'];
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={previous}
        title={previous}
        onClick={() => step(-1)}
      >
        <Icon icon={faChevronLeft} />
      </button>
      <h2 className="title-section" aria-live="polite">
        {month ? monthName(day) : rangeName(from, to)}
      </h2>
      <button
        type="button"
        className="icon-button"
        aria-label={next}
        title={next}
        onClick={() => step(1)}
      >
        <Icon icon={faChevronRight} />
      </button>
      <button
        type="button"
        className="button button-secondary button-sm"
        onClick={() => onGo(today)}
      >
        Hoje
      </button>
    </>
  );
}
