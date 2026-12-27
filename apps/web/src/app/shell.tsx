import {
  faBell,
  faChevronRight,
  faEllipsis,
  faGear,
  faSun,
  faWifi,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useNoticeSync, useNotices } from '../features/avisos/notices';
import { useMe } from '../features/contas/session';
import { Avatar } from '../features/perfil/avatar';
import { MODULES } from '../features/modulos/modules';
import { timeText } from '../shared/lib/dates';
import { useLastUpdate, useOnline } from '../shared/lib/hooks';
import { Icon } from '../shared/ui/icon';
import { Screen } from '../shared/ui/screen';

interface Item {
  path: string;
  title: string;
  icon: IconDefinition;
}

const TODAY: Item = { path: '/', title: 'Hoje', icon: faSun };
const NOTICES: Item = { path: '/avisos', title: 'Avisos', icon: faBell };
const SETTINGS: Item = { path: '/ajustes', title: 'Ajustes', icon: faGear };
const MORE: Item = { path: '/mais', title: 'Mais', icon: faEllipsis };
/** No celular cabem cinco. O restante fica em Mais. */
const BOTTOM: Item[] = [TODAY, ...MODULES.slice(0, 3), MORE];
const INSIDE_MORE: Item[] = [...MODULES.slice(3), NOTICES, SETTINGS];

function NavItem({ item, count = 0 }: { item: Item; count?: number }) {
  return (
    <NavLink className="nav-item" to={item.path} end={item.path === '/'}>
      <Icon icon={item.icon} />
      <span>{item.title}</span>
      {count > 0 && (
        <span className="nav-count">
          {count}
          <span className="visually-hidden"> sem ler</span>
        </span>
      )}
    </NavLink>
  );
}

function Person() {
  const me = useMe();
  return (
    <div className="person">
      <Avatar person={me} />
      <span>{me.name}</span>
    </div>
  );
}

export function Shell() {
  useNoticeSync();
  const unread = useNotices().data?.unread ?? 0;
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    window.scrollTo(0, 0);
    // Leva o leitor de tela e o teclado para o conteúdo novo.
    main.current?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Principal">
        <div className="screen-title brand">
          <img className="mark-r" alt="" src="/simbolos/r-512.png" />
          <span className="title-section">The Marques</span>
        </div>
        {[TODAY, ...MODULES].map((item) => (
          <NavItem key={item.path} item={item} />
        ))}
        <span className="spacer" />
        <Person />
        <NavItem item={NOTICES} count={unread} />
        <NavItem item={SETTINGS} />
      </nav>
      <div>
        <OfflineBanner />
        <main className="main" ref={main} tabIndex={-1} style={{ outline: 'none' }}>
          <Outlet />
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Principal">
        {BOTTOM.map((item) => (
          <NavItem key={item.path} item={item} />
        ))}
      </nav>
    </div>
  );
}

function OfflineBanner() {
  const online = useOnline();
  const updatedAt = useLastUpdate();
  const { timezone } = useMe();
  if (online) return null;
  return (
    <div className="banner" role="status">
      <Icon icon={faWifi} />
      <span>
        Você está sem internet.
        {updatedAt && (
          <>
            {' '}
            Mostrando os dados de <span className="value">{timeText(updatedAt, timezone)}</span>.
          </>
        )}
      </span>
    </div>
  );
}

export function MorePage() {
  const unread = useNotices().data?.unread ?? 0;
  return (
    <Screen title="Mais">
      <Person />
      <ul className="plain-list card">
        {INSIDE_MORE.map((item) => (
          <li key={item.path}>
            <NavItem item={item} count={item === NOTICES ? unread : 0} />
            <Icon icon={faChevronRight} />
          </li>
        ))}
      </ul>
    </Screen>
  );
}
