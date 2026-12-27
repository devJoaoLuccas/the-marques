import { faHourglassHalf, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import type { CSSProperties } from 'react';
import { useLasting } from '../lib/hooks';
import { Button } from './button';
import { Icon } from './icon';

const BARS = ['--accent-nightwing', '--identity-red', '--identity-gold', '--identity-green'];

/** Abertura do app. Só aparece se passar de 300 ms, para não piscar. */
export function Splash({ onRetry }: { onRetry: () => void }) {
  const visible = useLasting(true, 300);
  if (!visible) return null;
  return (
    <div className="splash" role="status">
      <img className="mark-r" alt="" src="/simbolos/r-512.png" />
      <p className="title-screen">The Marques</p>
      <div className="splash-bar" aria-hidden="true">
        {BARS.map((color, i) => (
          <i
            key={color}
            style={{ '--c': `var(${color})`, '--d': `${i * 150}ms` } as CSSProperties}
          />
        ))}
      </div>
      <p className="muted">Abrindo sua rotina</p>
      <SlowLoading active onRetry={onRetry} />
    </div>
  );
}

const Skeleton = ({ width, height }: { width: string; height: string }) => (
  <span className="skeleton" style={{ '--sk-w': width, '--sk-h': height } as CSSProperties} />
);

/** Lugar reservado de uma lista, com o tamanho parecido com o do conteúdo. */
export function LoadingList({ label, onRetry }: { label: string; onRetry: () => void }) {
  const visible = useLasting(true, 300);
  return (
    <>
      {visible && (
        <>
          <p className="visually-hidden" role="status">
            {label}
          </p>
          <ul className="plain-list" aria-hidden="true">
            {['62%', '44%', '56%'].map((width) => (
              <li key={width}>
                <Skeleton width={width} height="16px" />
              </li>
            ))}
          </ul>
        </>
      )}
      <SlowLoading active onRetry={onRetry} />
    </>
  );
}

/** Depois de 10 segundos, diz que está demorando e deixa a pessoa agir. */
export function SlowLoading({ active, onRetry }: { active: boolean; onRetry: () => void }) {
  if (!useLasting(active, 10_000)) return null;
  return (
    <div className="toasts">
      <div className="toast" role="status">
        <Icon icon={faHourglassHalf} />
        <span>Está demorando mais que o normal.</span>
        <Button icon={faRotateRight} onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    </div>
  );
}
