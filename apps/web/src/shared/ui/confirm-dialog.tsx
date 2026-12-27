import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { useId, useLayoutEffect, useRef } from 'react';
import { Button } from './button';
import { Icon } from './icon';

interface Props {
  icon: IconDefinition;
  title: string;
  text: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** O <dialog> do navegador já prende o foco, fecha com Esc e devolve o foco ao sair. */
export function ConfirmDialog({ icon, title, text, confirm, cancel, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Fecha antes de a janela sair da página: depois disso o navegador não devolve mais o foco.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  // Em desenvolvimento o React monta duas vezes: o aviso de fechamento da primeira chega com a janela já reaberta.
  const closed = () => {
    if (!ref.current?.open) onClose();
  };
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={closed}>
      <div className="dialog-head">
        <span className="dialog-icon is-robin">
          <Icon icon={icon} />
        </span>
        <h2 className="title-section" id={titleId}>
          {title}
        </h2>
      </div>
      <p>{text}</p>
      <div className="dialog-actions">
        <Button icon={faXmark} onClick={onClose}>
          {cancel}
        </Button>
        <Button icon={icon} kind="danger-solid" onClick={onConfirm}>
          {confirm}
        </Button>
      </div>
    </dialog>
  );
}
