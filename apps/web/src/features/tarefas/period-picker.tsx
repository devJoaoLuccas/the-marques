import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { addDays, addMonths, monthName, rangeName, weekOf, type Day } from '../../shared/lib/day';
import { Icon } from '../../shared/ui/icon';

export type PeriodUnit = 'semana' | 'mes' | 'ano';

/** O primeiro e o último dia do período em que o dia está. */
export function periodRange(unit: PeriodUnit, day: Day): [Day, Day] {
  if (unit === 'semana') {
    const week = weekOf(day);
    return [week[0] ?? day, week[6] ?? day];
  }
  if (unit === 'ano') return [`${day.slice(0, 4)}-01-01`, `${day.slice(0, 4)}-12-31`];
  const first = `${day.slice(0, 7)}-01`;
  return [first, addDays(addMonths(first, 1), -1)];
}

const UNITS = {
  semana: {
    steps: ['Semana anterior', 'Próxima semana'],
    name: (day: Day) => rangeName(...periodRange('semana', day)),
    step: (day: Day, by: number) => addDays(day, 7 * by),
  },
  mes: { steps: ['Mês anterior', 'Próximo mês'], name: monthName, step: addMonths },
  ano: {
    steps: ['Ano anterior', 'Próximo ano'],
    name: (day: Day) => day.slice(0, 4),
    step: (day: Day, by: number) => addMonths(day, 12 * by),
  },
};

interface Props {
  unit: PeriodUnit;
  day: Day;
  today: Day;
  onGo: (day: Day) => void;
}

export function PeriodPicker({ unit, day, today, onGo }: Props) {
  const { steps, name, step } = UNITS[unit];
  const [previous, next] = steps;
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={previous}
        title={previous}
        onClick={() => onGo(step(day, -1))}
      >
        <Icon icon={faChevronLeft} />
      </button>
      <h2 className="title-section" aria-live="polite">
        {name(day)}
      </h2>
      <button
        type="button"
        className="icon-button"
        aria-label={next}
        title={next}
        onClick={() => onGo(step(day, 1))}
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
