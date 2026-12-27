import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { faRotateRight, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { useEffect, type ReactNode } from 'react';
import { Button } from './button';
import { Icon } from './icon';

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | The Marques`;
  }, [title]);
}

export function Screen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  useTitle(title);
  return (
    <div className="page">
      <header className="screen-title">
        <span className="sticks" />
        <div>
          <h1 className="title-screen">{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
      </header>
      {children}
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="title-section">{title}</h2>
      {children}
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon?: IconDefinition;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon ? <Icon icon={icon} /> : <img className="mark-r" alt="" src="/simbolos/r-512.png" />}
      <h2 className="title-section">{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}

export function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="toast is-error" role="alert">
      <Icon icon={faTriangleExclamation} />
      <span>{error.message}</span>
      <Button icon={faRotateRight} onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}
