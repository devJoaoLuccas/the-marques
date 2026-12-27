import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { addDays, addMonths, monthName, rangeName, weekOf, type Day } from '../../shared/lib/day';
import { Icon } from '../../shared/ui/icon';

export type PeriodUnit = 'semana' | 'mes';

const UNITS = {
  semana: {
    steps: ['Semana anterior', 'Próxima semana'],
    name: (day: Day) => {
      const week = weekOf(day);
      return rangeName(week[0] ?? day, week[6] ?? day);
    },
    step: (day: Day, by: number) => addDays(day, 7 * by),
  },
  mes: { steps: ['Mês anterior', 'Próximo mês'], name: monthName, step: addMonths },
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
