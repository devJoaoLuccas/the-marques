import {
  faCalendarDays,
  faChevronLeft,
  faChevronRight,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ToggleEvent } from 'react';
import {
  addMonths,
  dayAndMonth,
  dayNumber,
  fullDay,
  isDay,
  monthName,
  monthWeeks,
  shortMonth,
  shortWeekday,
  stepDay,
  type Day,
} from '../lib/day';
import { Button } from './button';
import { message, useDescription } from './field';
import { Icon } from './icon';

const GAP = 8;

interface Props {
  label: string;
  /** Vazio quando não há dia. */
  value: Day;
  today: Day;
  error?: string | undefined;
  hint?: string | undefined;
  /** O que mostrar sem um dia. */
  empty?: string;
  /** Falso quando o valor não foi escolhido aqui, e então não há o que limpar. */
  clearable?: boolean;
  onChange: (day: Day) => void;
}

/**
 * Escolhe um dia em um calendário do próprio app. O popover do navegador fica acima da janela de
 * edição, fecha com Esc ou com um clique fora e devolve o foco ao botão.
 */
export function DateField({
  label,
  value,
  today,
  error,
  hint,
  empty = 'Sem dia',
  clearable = value !== '',
  onChange,
}: Props) {
  const { id, messageId } = useDescription(error, hint);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const takeFocus = useRef(false);
  /** O dia em que o teclado está. O mês dele é o que aparece. */
  const [cursor, setCursor] = useState<Day>(value || today);
  const [choosingMonth, setChoosingMonth] = useState(false);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(`${cursor.slice(0, 4)}-01-01`, i));
  const weeks = monthWeeks(cursor);

  const place = () => {
    if (!button.current || !panel.current) return;
    const { top, bottom, left } = button.current.getBoundingClientRect();
    const { offsetHeight: height, offsetWidth: width, style } = panel.current;
    const below = bottom + GAP;
    const fits = below + height <= window.innerHeight - GAP;
    style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - width - GAP))}px`;
    style.top = `${fits ? below : Math.max(GAP, top - height - GAP)}px`;
  };
  const focusCursor = () =>
    panel.current?.querySelector<HTMLElement>('.date-day[tabindex="0"]')?.focus();
  useEffect(() => {
    if (!takeFocus.current) return;
    takeFocus.current = false;
    focusCursor();
  }, [cursor, choosingMonth]);

  const toggled = ({ newState }: ToggleEvent) => {
    if (newState !== 'open') return;
    place();
    focusCursor();
  };
  const go = (day: Day, focus = false) => {
    if (!isDay(day)) return;
    takeFocus.current = focus;
    setCursor(day);
  };
  const pick = (day: Day) => {
    onChange(day);
    panel.current?.hidePopover();
  };
  const walk = (event: KeyboardEvent) => {
    const next = stepDay(cursor, event.key);
    if (!next || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    go(next, true);
  };
  const step = choosingMonth ? 12 : 1;
  const [previous, next] = choosingMonth
    ? ['Ano anterior', 'Próximo ano']
    : ['Mês anterior', 'Próximo mês'];

  return (
    <div className="field">
      <span id={`${id}-l`} className="field-label">
        {label}
      </span>
      <button
        ref={button}
        type="button"
        id={id}
        className={`input date-button ${error ? 'is-invalid' : ''}`.trim()}
        aria-labelledby={`${id}-l ${id}`}
        aria-describedby={error || hint ? messageId : undefined}
        aria-haspopup="dialog"
        popoverTarget={panelId}
        onClick={() => {
          setCursor(value || today);
          setChoosingMonth(false);
        }}
      >
        <span className={value ? '' : 'date-empty'}>{value ? fullDay(value) : empty}</span>
        <Icon icon={faCalendarDays} />
      </button>
      {message(messageId, error, hint)}
      <div
        ref={panel}
        id={panelId}
        popover="auto"
        className="date-panel"
        role="dialog"
        aria-label={`Escolher: ${label}`}
        onToggle={toggled}
      >
        <div className="date-head">
          <button
            type="button"
            className="icon-button"
            aria-label={previous}
            title={previous}
            onClick={() => go(addMonths(cursor, -step))}
          >
            <Icon icon={faChevronLeft} />
          </button>
          <button
            type="button"
            className="button button-ghost button-sm"
            aria-expanded={choosingMonth}
            title="Escolher o mês"
            onClick={() => setChoosingMonth(!choosingMonth)}
          >
            {choosingMonth ? cursor.slice(0, 4) : monthName(cursor)}
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={next}
            title={next}
            onClick={() => go(addMonths(cursor, step))}
          >
            <Icon icon={faChevronRight} />
          </button>
        </div>
        {choosingMonth ? (
          <div className="date-months">
            {months.map((month) => (
              <button
                key={month}
                type="button"
                className="date-day"
                aria-label={monthName(month)}
                aria-pressed={month.slice(0, 7) === cursor.slice(0, 7)}
                onClick={() => {
                  takeFocus.current = true;
                  setCursor(month);
                  setChoosingMonth(false);
                }}
              >
                {shortMonth(month)}
              </button>
            ))}
          </div>
        ) : (
          <table className="date-days" onKeyDown={walk}>
            <caption className="visually-hidden">{monthName(cursor)}</caption>
            <thead>
              <tr>
                {weeks[0]?.map((day) => (
                  <th key={day} scope="col">
                    {shortWeekday(day)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0]}>
                  {week.map((day) => (
                    <td key={day}>
                      <button
                        type="button"
                        className={`date-day ${day.slice(0, 7) === cursor.slice(0, 7) ? '' : 'is-out'}`.trim()}
                        aria-label={`${dayAndMonth(day)}${day === today ? ', hoje' : ''}`}
                        aria-pressed={day === value}
                        aria-current={day === today ? 'date' : undefined}
                        // As setas andam entre os dias: o Tab passa pelo calendário em um passo só.
                        tabIndex={day === cursor ? 0 : -1}
                        onClick={() => pick(day)}
                      >
                        {dayNumber(day)}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="date-actions">
          <Button icon={faXmark} kind="ghost" disabled={!clearable} onClick={() => pick('')}>
            Limpar
          </Button>
          <Button icon={faCalendarDays} kind="soft" onClick={() => pick(today)}>
            Hoje
          </Button>
        </div>
      </div>
    </div>
  );
}
