import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { EmptyState, Screen } from '../../shared/ui/screen';
import { useMe } from '../contas/session';
import type { AppModule } from './modules';

interface Props {
  module: AppModule;
  /** A tela do módulo. Sem ela, o módulo ainda está por vir. */
  children?: ReactNode;
}

export function ModulePage({ module: { id, title, icon, soon = '' }, children }: Props) {
  const { modules } = useMe();
  return (
    <Screen title={title}>
      {modules.includes(id) ? (
        (children ?? <EmptyState icon={icon} title="Em breve" text={soon} />)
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
