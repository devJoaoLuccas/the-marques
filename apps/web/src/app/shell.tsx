import {
  faAnglesLeft,
  faAnglesRight,
  faBell,
  faChevronRight,
  faEllipsis,
  faGear,
  faSun,
  faWifi,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useNoticeSync, useNotices } from '../features/avisos/notices';
import { useMe } from '../features/contas/session';
import { MODULES } from '../features/modulos/modules';
import { timeText } from '../shared/lib/dates';
import { useLastUpdate, useOnline } from '../shared/lib/hooks';
import { useMenuCollapsed } from '../shared/lib/menu';
import { Icon } from '../shared/ui/icon';
import { Screen } from '../shared/ui/screen';
import { PersonMenu } from './person-menu';
import { RouteBats } from './route-bats';

interface Item {
  path: string;
  title: string;
  icon: IconDefinition;
}

const TODAY: Item = { path: '/', title: 'Hoje', icon: faSun };
const NOTICES: Item = { path: '/avisos', title: 'Avisos', icon: faBell };
const SETTINGS: Item = { path: '/ajustes', title: 'Ajustes', icon: faGear };
const MORE: Item = { path: '/mais', title: 'Mais', icon: faEllipsis };

/** Os módulos escolhidos. No celular cabem três na barra, e o restante fica em Mais. */
function useMyModules() {
  const { modules } = useMe();
  const mine = MODULES.filter(({ id }) => modules.includes(id));
  return { mine, inBar: mine.slice(0, 3), inMore: mine.slice(3) };
}

interface NavItemProps {
  item: Item;
  count?: number;
  /** Só o ícone à vista: o nome aparece ao passar o mouse e segue para o leitor de tela. */
  iconOnly?: boolean;
}

function NavItem({ item, count = 0, iconOnly = false }: NavItemProps) {
  return (
    <NavLink
      className="nav-item"
      to={item.path}
      end={item.path === '/'}
      title={iconOnly ? item.title : undefined}
    >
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

export function Shell() {
  useNoticeSync();
  const { mine, inBar } = useMyModules();
  const unread = useNotices().data?.unread ?? 0;
  const [collapsed, toggleMenu] = useMenuCollapsed();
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
    <div className={`shell ${collapsed ? 'is-collapsed' : ''}`.trim()}>
      <RouteBats />
      <nav className="sidebar" aria-label="Principal">
        <Link className="screen-title brand" to="/" title="Ir para Hoje">
          <img className="mark-r" alt="" src="/simbolos/r-512.png" />
          <span className="title-section">The Marques</span>
        </Link>
        <NavItem item={NOTICES} count={unread} iconOnly={collapsed} />
        {[TODAY, ...mine].map((item) => (
          <NavItem key={item.path} item={item} iconOnly={collapsed} />
        ))}
        <span className="spacer" />
        <button
          type="button"
          className="nav-item nav-button"
          aria-expanded={!collapsed}
          title={collapsed ? 'Abrir menu' : undefined}
          onClick={toggleMenu}
        >
          <Icon icon={collapsed ? faAnglesRight : faAnglesLeft} />
          <span>{collapsed ? 'Abrir menu' : 'Recolher menu'}</span>
        </button>
        <PersonMenu />
      </nav>
      <div>
        <OfflineBanner />
        <main className="main" ref={main} tabIndex={-1} style={{ outline: 'none' }}>
          <Outlet />
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Principal">
        {[TODAY, ...inBar, MORE].map((item) => (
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
  const { inMore } = useMyModules();
  const unread = useNotices().data?.unread ?? 0;
  return (
    <Screen title="Mais">
      <PersonMenu />
      <ul className="plain-list card">
        {[...inMore, NOTICES, SETTINGS].map((item) => (
          <li key={item.path}>
            <NavItem item={item} count={item === NOTICES ? unread : 0} />
            <Icon icon={faChevronRight} />
          </li>
        ))}
      </ul>
    </Screen>
  );
}
