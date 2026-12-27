import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { faSpinner } from '@fortawesome/free-solid-svg-icons';
import type { ButtonHTMLAttributes } from 'react';
import { Icon } from './icon';

type Kind = 'primary' | 'secondary' | 'success' | 'ghost' | 'soft' | 'danger' | 'danger-solid';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconDefinition;
  kind?: Kind;
  loading?: boolean;
}

/** Enquanto carrega, segue focável e avisa o leitor de tela, mas não repete a ação. */
export function Button({
  icon,
  kind = 'secondary',
  loading = false,
  type = 'button',
  className = '',
  children,
  onClick,
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      type={type}
      className={`button button-${kind} ${loading ? 'is-loading' : ''} ${className}`.trim()}
      aria-disabled={loading || undefined}
      onClick={(event) => {
        if (loading) event.preventDefault();
        else onClick?.(event);
      }}
    >
      <Icon icon={loading ? faSpinner : icon} />
      {children}
    </button>
  );
}
