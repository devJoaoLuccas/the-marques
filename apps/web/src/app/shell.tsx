import {
  faAnglesLeft,
  faAnglesRight,
  faBell,
  faChevronDown,
  faChevronRight,
  faEllipsis,
  faGear,
  faPlus,
  faSun,
  faWifi,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useNoticeSync, useNotices } from '../features/avisos/notices';
import { useMe } from '../features/contas/session';
import { MODULES, type AppModule } from '../features/modulos/modules';
import { TaskActionsProvider } from '../features/tarefas/task-actions';
import { useTaskActions } from '../features/tarefas/task-actions-context';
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

/** Os módulos escolhidos. No celular cabem dois na barra, com o botão de criar no meio. */
function useMyModules() {
  const { modules } = useMe();
  const mine = MODULES.filter(({ id }) => modules.includes(id));
  const canAdd = modules.includes('tarefas');
  const fits = canAdd ? 2 : 3;
  return { mine, canAdd, inBar: mine.slice(0, fits), inMore: mine.slice(fits) };
}

interface NavItemProps {
  item: Item;
  count?: number;
  /** Só o ícone à vista: o nome aparece ao passar o mouse e segue para o leitor de tela. */
  iconOnly?: boolean;
  /** Marca o item só no próprio endereço, e não nos que ficam dentro dele. */
  end?: boolean;
}

function NavItem({ item, count = 0, iconOnly = false, end = item.path === '/' }: NavItemProps) {
  return (
    <NavLink
      className="nav-item"
      to={item.path}
      end={end}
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

/** Um módulo com mais de uma página: o clique abre a lista delas embaixo do nome. */
function NavGroup({
  module,
  pages,
  iconOnly,
}: {
  module: AppModule;
  pages: Item[];
  iconOnly: boolean;
}) {
  const { pathname } = useLocation();
  const id = useId();
  const inside = pathname === module.path || pathname.startsWith(`${module.path}/`);
  // Entrar no módulo abre a lista e sair fecha. No mesmo lugar, vale o último clique.
  const [open, setOpen] = useState(inside);
  const [wasInside, setWasInside] = useState(inside);
  if (wasInside !== inside) {
    setWasInside(inside);
    setOpen(inside);
  }
  return (
    <>
      <button
        type="button"
        className={`nav-item nav-button ${inside && !open ? 'is-inside' : ''}`.trim()}
        aria-expanded={open}
        aria-controls={id}
        title={iconOnly ? module.title : undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon icon={module.icon} />
        <span>{module.title}</span>
        <Icon icon={faChevronDown} />
      </button>
      <ul id={id} className="nav-pages" hidden={!open}>
        {pages.map((page) => (
          <li key={page.path}>
            <NavItem item={page} iconOnly={iconOnly} end={page.path === module.path} />
          </li>
        ))}
      </ul>
    </>
  );
}

export const Shell = () => (
  <TaskActionsProvider>
    <Frame />
  </TaskActionsProvider>
);

function Frame() {
  useNoticeSync();
  const { mine, inBar, canAdd } = useMyModules();
  const { create } = useTaskActions();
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
        <NavItem item={TODAY} iconOnly={collapsed} />
        {mine.map((module) =>
          module.pages ? (
            <NavGroup key={module.path} module={module} pages={module.pages} iconOnly={collapsed} />
          ) : (
            <NavItem key={module.path} item={module} iconOnly={collapsed} />
          ),
        )}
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
        {[TODAY, ...inBar.slice(0, 1)].map((item) => (
          <NavItem key={item.path} item={item} />
        ))}
        {canAdd && (
          <button
            type="button"
            className="nav-add"
            aria-label="Nova tarefa"
            onClick={() => create()}
          >
            <Icon icon={faPlus} />
          </button>
        )}
        {[...inBar.slice(1), MORE].map((item) => (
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
