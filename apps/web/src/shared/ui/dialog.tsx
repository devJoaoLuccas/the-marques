import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icon';

interface Props {
  icon: IconDefinition;
  /** Cor do ícone. O vermelho é para o que se perde. */
  tone?: 'robin' | 'nightwing';
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** O <dialog> do navegador já prende o foco, fecha com Esc e devolve o foco ao sair. */
export function Dialog({ icon, tone = 'nightwing', title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Fecha antes de a janela sair da página: depois disso o navegador não devolve mais o foco.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  // Em desenvolvimento o React monta duas vezes: o aviso de fechamento da primeira chega com a janela já reaberta.
  // Quando a janela já saiu da página, quem a tirou decidiu o que vem depois.
  const closed = () => {
    if (ref.current && !ref.current.open) onClose();
  };
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={closed}>
      <div className="dialog-head">
        <span className={`dialog-icon is-${tone}`}>
          <Icon icon={icon} />
        </span>
        <h2 className="title-section" id={titleId}>
          {title}
        </h2>
      </div>
      {children}
    </dialog>
  );
}
