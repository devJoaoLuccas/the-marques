import { Navigate, Outlet, useLocation } from 'react-router';
import { faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { NetworkError } from '../../shared/api/api-error';
import { Button } from '../../shared/ui/button';
import { FaultScreen } from '../../shared/ui/fault-screen';
import { Splash } from '../../shared/ui/loading';
import { MeContext, useSession } from './session';

/** Sem sessão, guarda para onde a pessoa ia e a leva para entrar. */
export function RequireSession() {
  const { data, isPending, isFetching, fetchStatus, error, refetch } = useSession();
  const { pathname } = useLocation();
  if (data) {
    return (
      <MeContext value={data}>
        <Outlet />
      </MeContext>
    );
  }
  const retry = () => void refetch();
  // Sem internet, o pedido fica na espera em vez de falhar.
  if (error instanceof NetworkError || fetchStatus === 'paused') {
    return (
      <FaultScreen
        fault="offline"
        title="Sem conexão"
        text="Não conseguimos falar com o The Marques. Confira sua internet e tente de novo."
      >
        <Button icon={faRotateRight} kind="primary" loading={isFetching} onClick={retry}>
          Tentar novamente
        </Button>
      </FaultScreen>
    );
  }
  if (isPending) return <Splash onRetry={retry} />;
  if (error) {
    return (
      <FaultScreen fault="crash" title="Algo falhou" text={error.message}>
        <Button icon={faRotateRight} kind="primary" loading={isFetching} onClick={retry}>
          Tentar novamente
        </Button>
      </FaultScreen>
    );
  }
  return <Navigate to="/entrar" replace state={{ from: pathname }} />;
}

/** Quem já entrou não precisa ver a entrada. */
export function RequireVisitor() {
  const { data } = useSession();
  const state = useLocation().state as { from?: string } | null;
  return data ? <Navigate to={state?.from ?? '/'} replace /> : <Outlet />;
}
