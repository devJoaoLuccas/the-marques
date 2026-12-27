import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useId, useRef } from 'react';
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
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={onClose}>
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
