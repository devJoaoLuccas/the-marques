import { Link } from 'react-router';
import { EmptyState, Screen } from '../../shared/ui/screen';
import { useMe } from '../contas/session';
import type { AppModule } from './modules';

export function ModulePage({ module: { id, title, icon, soon } }: { module: AppModule }) {
  const { modules } = useMe();
  return (
    <Screen title={title}>
      {modules.includes(id) ? (
        <EmptyState icon={icon} title="Em breve" text={soon} />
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
