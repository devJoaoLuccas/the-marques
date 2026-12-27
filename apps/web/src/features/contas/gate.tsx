import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';
import { meKey } from '../../shared/api/query-client';
import { fetchMe } from './session';

const CLOSED_AT = 680;
const FINISHED_AT = 1_400;
const wait = (milliseconds: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const GateContext = createContext<() => Promise<void>>(() => Promise.resolve());

/** Chama depois de a sessão existir: fecha o portão, troca para o app e abre de novo. */
export const useGrantAccess = () => use(GateContext);

export function Gate() {
  return (
    <div className="gate" aria-hidden="true">
      <i className="gate-l">
        <b />
      </i>
      <i className="gate-r" />
    </div>
  );
}

export function GateProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [moving, setMoving] = useState(false);
  const grant = useCallback(async () => {
    const me = await fetchMe();
    if (!me)
      throw new Error('O navegador não guardou a sua entrada. Libere os cookies deste site.');
    if (!reducedMotion()) {
      setMoving(true);
      setTimeout(() => setMoving(false), FINISHED_AT);
      await wait(CLOSED_AT);
    }
    // Com alguém na sessão, a rota de entrada leva sozinha para dentro do app.
    client.setQueryData(meKey, me);
  }, [client]);
  return (
    <GateContext value={grant}>
      {children}
      {moving && (
        <div className="auth is-granted is-behind" data-theme="dark">
          <Gate />
        </div>
      )}
    </GateContext>
  );
}
