import { faCircleExclamation, faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Icon } from './icon';

interface Labels {
  label: string;
  error?: string | undefined;
  hint?: string;
}
type Props = InputHTMLAttributes<HTMLInputElement> & Labels;

export const message = (
  id: string,
  error: string | undefined,
  hint: string | undefined,
): ReactNode =>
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

export function useDescription(error?: string, hint?: string) {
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

export function SelectField({
  label,
  error,
  hint,
  children,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & Labels) {
  const { id, messageId, described } = useDescription(error, hint);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select className="input" {...select} {...described}>
        {children}
      </select>
      {message(messageId, error, hint)}
    </div>
  );
}

export function TextField({
  label,
  error,
  hint,
  ...text
}: TextareaHTMLAttributes<HTMLTextAreaElement> & Labels) {
  const { id, messageId, described } = useDescription(error, hint);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea className="input" rows={3} {...text} {...described} />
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
