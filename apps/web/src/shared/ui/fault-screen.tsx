import type { ReactNode } from 'react';
import { CaveScene, type CaveMood } from './cave-scene';
import { useTitle } from './screen';

type Fault = Exclude<CaveMood, 'loading'>;

const STATUS: Record<Fault, string> = {
  crash: 'Sistema interrompido',
  offline: 'Sem sinal',
  lost: 'Fora do mapa',
};

/** Tela inteira para quando não há o que mostrar. Não depende da API nem de quem entrou. */
export function FaultScreen({
  fault,
  title,
  text,
  children,
}: {
  fault: Fault;
  title: string;
  text: string;
  children: ReactNode;
}) {
  useTitle(title);
  return (
    <div className={`auth fault is-${fault}`} data-theme="dark">
      <CaveScene mood={fault} />
      <main className="auth-main">
        <div className="auth-form" role="alert">
          <p className="access">
            <i />
            <span>{STATUS[fault]}</span>
          </p>
          <h1 className="fault-title">{title}</h1>
          <p className="fault-text">{text}</p>
          <div className="fault-actions">{children}</div>
        </div>
      </main>
    </div>
  );
}
