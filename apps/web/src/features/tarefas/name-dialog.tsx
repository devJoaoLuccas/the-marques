import { faFloppyDisk, faPen, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { ApiError } from '../../shared/api/api-error';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Field } from '../../shared/ui/field';

interface Props {
  title: string;
  label: string;
  /** O que dizer quando o nome fica vazio. */
  missing: string;
  action: string;
  maxLength: number;
  /** O nome atual, ao editar. */
  current?: string | undefined;
  save: { isPending: boolean; error: Error | null };
  onSave: (name: string) => void;
  onClose: () => void;
  /** O que mais dá para escolher, abaixo do nome. */
  children?: ReactNode;
}

/** Cria ou muda o nome de algo simples, como um projeto ou uma categoria. */
export function NameDialog(props: Props) {
  const { title, label, missing, action, maxLength, current, save, onSave, onClose } = props;
  const online = useOnline();
  const [name, setName] = useState(current ?? '');
  const [empty, setEmpty] = useState(false);
  const problem = save.error instanceof ApiError ? save.error.field('name') : undefined;
  const editing = current !== undefined;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (save.isPending || !online) return;
    if (name.trim()) onSave(name.trim());
    else setEmpty(true);
  };
  return (
    <Dialog icon={editing ? faPen : faPlus} title={title} onClose={onClose}>
      <form className="form" noValidate onSubmit={submit}>
        <Field
          label={label}
          value={name}
          maxLength={maxLength}
          autoFocus
          error={empty ? missing : (problem ?? save.error?.message)}
          onChange={(e) => {
            setName(e.target.value);
            setEmpty(false);
          }}
        />
        {props.children}
        <div className="dialog-actions">
          <Button icon={faXmark} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            icon={editing ? faFloppyDisk : faPlus}
            kind="primary"
            disabled={!online}
            loading={save.isPending}
          >
            {action}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
