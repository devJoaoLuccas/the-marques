import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { EmptyState, Screen } from '../../shared/ui/screen';
import { useMe } from '../contas/session';
import type { AppModule } from './modules';

interface Props {
  module: AppModule;
  /** O nome da página, quando o módulo tem mais de uma. */
  title?: string;
  /** A tela do módulo. Sem ela, o módulo ainda está por vir. */
  children?: ReactNode;
}

export function ModulePage({ module, title = module.title, children }: Props) {
  const { id, icon, soon = '' } = module;
  const { modules } = useMe();
  return (
    <Screen title={title}>
      {modules.includes(id) ? (
        <>
          <ModuleTabs module={module} />
          {children ?? <EmptyState icon={icon} title="Em breve" text={soon} />}
        </>
      ) : (
        <EmptyState
          icon={icon}
          title="Módulo desligado"
          text="Você não escolheu este módulo. Para usar, marque em Ajustes."
        >
          <Link className="button button-primary" to="/ajustes">
            Ir para Ajustes
          </Link>
        </EmptyState>
      )}
    </Screen>
  );
}

/** Aparecem quando o menu lateral não mostra as páginas: no celular e com o menu recolhido. */
function ModuleTabs({ module: { title, pages, path: root } }: { module: AppModule }) {
  if (!pages) return null;
  return (
    <nav className="module-tabs" aria-label={`Páginas de ${title}`}>
      {pages.map((page) => (
        <NavLink key={page.path} to={page.path} end={page.path === root}>
          {page.title}
        </NavLink>
      ))}
    </nav>
  );
}
