import { faCircleExclamation, faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon } from './icon';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
  hint?: string;
}

const message = (id: string, error: string | undefined, hint: string | undefined): ReactNode =>
  error ? (
    <span className="field-error" id={id}>
      <Icon icon={faCircleExclamation} />
      {error}
    </span>
  ) : (
    hint && (
      <span className="field-hint" id={id}>
        {hint}
      </span>
    )
  );

function useDescription(error?: string, hint?: string) {
  const id = useId();
  const messageId = `${id}-m`;
  return {
    id,
    messageId,
    described: {
      id,
      ...(error || hint ? { 'aria-describedby': messageId } : {}),
      ...(error ? { 'aria-invalid': true } : {}),
    },
  };
}

export function Field({ label, error, hint, ...input }: Props) {
  const { id, messageId, described } = useDescription(error, hint);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input className="input" type="text" {...input} {...described} />
      {message(messageId, error, hint)}
    </div>
  );
}

export function PasswordField({ label, error, hint, ...input }: Props) {
  const { id, messageId, described } = useDescription(error, hint);
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input className="input" type={visible ? 'text' : 'password'} {...input} {...described} />
        <button
          type="button"
          className="icon-button"
          aria-label="Mostrar a senha"
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <Icon icon={visible ? faEyeSlash : faEye} />
        </button>
      </div>
      {message(messageId, error, hint)}
    </div>
  );
}
