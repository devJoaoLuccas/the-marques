import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadError } from '../../shared/ui/screen';
import { Splash } from '../../shared/ui/loading';
import { MeContext, useSession } from './session';

/** Sem sessão, guarda para onde a pessoa ia e a leva para entrar. */
export function RequireSession() {
  const { data, isPending, error, refetch } = useSession();
  const { pathname } = useLocation();
  if (data) {
    return (
      <MeContext value={data}>
        <Outlet />
      </MeContext>
    );
  }
  if (isPending) return <Splash onRetry={() => void refetch()} />;
  if (error) {
    return (
      <div className="splash">
        <img className="mark-r" alt="" src="/simbolos/r-512.png" />
        <LoadError error={error} onRetry={() => void refetch()} />
      </div>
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
