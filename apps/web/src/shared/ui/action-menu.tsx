import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Icon } from './icon';

const GAP = 4;

export interface MenuAction {
  icon: IconDefinition;
  label: string;
  /** Uma explicação curta embaixo do nome. */
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => void;
}

interface Props {
  label: string;
  /** O que foi clicado: o menu abre junto dele. */
  anchor: HTMLElement;
  actions: MenuAction[];
  onClose: () => void;
}

/** Opções que abrem junto do que foi clicado. Fecha com Esc, com um clique fora ou ao rolar. */
export function ActionMenu({ label, anchor, actions, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const buttons = () => [
    ...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
  ];
  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return undefined;
    element.showPopover();
    const { top, bottom, left } = anchor.getBoundingClientRect();
    const { offsetHeight: height, offsetWidth: width, style } = element;
    const below = bottom + GAP;
    const fits = below + height <= window.innerHeight - GAP;
    style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - width - GAP))}px`;
    style.top = `${fits ? below : Math.max(GAP, top - height - GAP)}px`;
    element.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    return () => element.hidePopover();
  }, [anchor]);
  useLayoutEffect(() => {
    // O menu fica parado na tela: se o que foi clicado sair do lugar, ele fecha.
    const { top, left } = anchor.getBoundingClientRect();
    const scrolled = () => {
      const now = anchor.getBoundingClientRect();
      if (Math.abs(now.top - top) + Math.abs(now.left - left) > GAP) onClose();
    };
    window.addEventListener('scroll', scrolled, { capture: true, passive: true });
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('scroll', scrolled, { capture: true });
      window.removeEventListener('resize', onClose);
    };
  }, [anchor, onClose]);

  const walk = (event: KeyboardEvent) => {
    const all = buttons();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: (at + 1) % all.length,
      ArrowUp: (at - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[event.key];
    if (event.key === 'Tab') onClose();
    if (next === undefined) return;
    event.preventDefault();
    all[next]?.focus();
  };
  return (
    <div
      ref={menu}
      popover="auto"
      role="menu"
      aria-label={label}
      className="action-menu"
      onKeyDown={walk}
      onToggle={({ newState }) => {
        // No desenvolvimento o React monta duas vezes: só conta se ele continua fechado.
        if (newState === 'closed' && !menu.current?.matches(':popover-open')) onClose();
      }}
    >
      {actions.map(({ icon, label: name, hint, danger, disabled, run }) => (
        <button
          key={name}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={danger ? 'is-danger' : undefined}
          // Continua ao alcance do teclado, para a explicação ser lida.
          aria-disabled={disabled || undefined}
          onClick={() => {
            if (disabled) return;
            // Uma janela aberta daqui devolve o foco ao que foi clicado.
            anchor.focus({ preventScroll: true });
            onClose();
            run();
          }}
        >
          <Icon icon={icon} />
          <span>
            {name}
            {hint && <small>{hint}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}
