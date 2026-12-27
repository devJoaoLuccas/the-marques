import { faPause, faPlay } from '@fortawesome/free-solid-svg-icons';
import {
  createContext,
  memo,
  use,
  useEffect,
  useRef,
  useState,
  type SubmitEventHandler,
  type ReactNode,
} from 'react';
import { Outlet, useLocation } from 'react-router';
import { Icon } from '../../shared/ui/icon';
import { useTitle } from '../../shared/ui/screen';
import cave from './caverna/caverna.svg?raw';

const PAUSED = 'marques:caverna-pausada';

const ACCESS = {
  ready: 'Aguardando identificação',
  sent: 'Aguardando confirmação',
  denied: 'Acesso negado',
  granted: 'Acesso liberado',
} as const;
export type Access = keyof typeof ACCESS;

const AccessContext = createContext<(access: Access) => void>(() => undefined);

// O desenho é nosso, fica no repositório e não recebe dado de ninguém.
const Cave = memo(() => (
  <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: cave }} />
));
Cave.displayName = 'Cave';

/** A caverna fica montada entre uma tela e outra, para o cenário não recomeçar. */
export function AuthLayout() {
  const { pathname } = useLocation();
  const [access, setAccess] = useState<Access>('ready');
  const [paused, setPaused] = useState(() => localStorage.getItem(PAUSED) === 'sim');
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    main.current?.focus();
  }, [pathname]);

  const togglePause = () => {
    localStorage.setItem(PAUSED, paused ? 'nao' : 'sim');
    setPaused(!paused);
  };
  return (
    <div className={`auth is-${access} ${paused ? 'is-paused' : ''}`} data-theme="dark">
      <Cave />
      <main className="auth-main" ref={main} tabIndex={-1}>
        <AccessContext value={setAccess}>
          <Outlet key={pathname} />
        </AccessContext>
      </main>
      <button
        type="button"
        className="icon-button cave-pause"
        aria-pressed={paused}
        aria-label="Pausar animação"
        onClick={togglePause}
      >
        <Icon icon={paused ? faPlay : faPause} />
      </button>
    </div>
  );
}

interface CardProps {
  title: string;
  access?: Access;
  centered?: boolean;
  icon?: ReactNode;
  onSubmit?: () => void;
  children: ReactNode;
}

export function AuthCard({
  title,
  access = 'ready',
  centered = false,
  icon,
  onSubmit,
  children,
}: CardProps) {
  const setAccess = use(AccessContext);
  useTitle(title);
  useEffect(() => setAccess(access), [access, setAccess]);
  const submit: SubmitEventHandler = (event) => {
    event.preventDefault();
    onSubmit?.();
  };
  return (
    <form className="auth-form" noValidate onSubmit={submit}>
      <p className="access" role="status">
        <i />
        <span>{ACCESS[access]}</span>
      </p>
      {icon && <span className="auth-icon">{icon}</span>}
      <h1 className={`title-section ${centered ? 'center' : ''}`}>{title}</h1>
      {children}
    </form>
  );
}
