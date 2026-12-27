import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Button } from './button';
import { Dialog } from './dialog';

interface Props {
  icon: IconDefinition;
  title: string;
  text: string;
  confirm: string;
  cancel: string;
  /** Para uma escolha em que nada se perde. */
  safe?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmDialog = ({
  icon,
  title,
  text,
  confirm,
  cancel,
  safe = false,
  onConfirm,
  onClose,
}: Props) => (
  <Dialog icon={icon} tone={safe ? 'nightwing' : 'robin'} title={title} onClose={onClose}>
    <p>{text}</p>
    <div className="dialog-actions">
      <Button icon={faXmark} onClick={onClose}>
        {cancel}
      </Button>
      <Button icon={icon} kind={safe ? 'primary' : 'danger-solid'} onClick={onConfirm}>
        {confirm}
      </Button>
    </div>
  </Dialog>
);
