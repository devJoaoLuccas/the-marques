import type { CSSProperties } from 'react';

const BAT =
  'M0 0C-3-3-4-6-4-8C-7-5-9-5-12-9C-17-12-24-11-31-6C-26-6-24-3-23 1C-19-2-15-1-13 4C-9 1-4 3 0 9C4 3 9 1 13 4C15-1 19-2 23 1C24-3 26-6 31-6C24-11 17-12 12-9C9-5 7-5 4-8C4-6 3-3 0 0z';

// Cada morcego: de onde sai e para onde vai, em % da tela, tamanho final e atraso em ms.
const FLOCK = [
  [34, 58, -14, 6, 2.6, 0],
  [38, 54, 8, -16, 2.1, 60],
  [30, 62, -16, 44, 3.2, 90],
  [42, 56, 34, -18, 1.8, 40],
  [36, 60, 112, 14, 3, 130],
  [40, 52, 62, -18, 2.4, 20],
  [33, 55, -12, 78, 2.2, 170],
  [44, 58, 114, 52, 3.6, 70],
  [37, 57, 88, -16, 2, 110],
  [41, 61, 110, 88, 2.8, 200],
  [35, 53, 20, -18, 1.6, 220],
  [39, 59, 116, 32, 2.2, 260],
  [32, 60, -14, 24, 1.9, 280],
  [43, 55, 74, -18, 2.7, 240],
] as const;

/**
 * Revoada que sai do fundo e passa por quem olha. Não recebe toque nem aparece no leitor de tela.
 * Uma volta por montagem; com `loop`, repete enquanto a tela existir.
 */
export function Bats({ loop = false, overApp = false }: { loop?: boolean; overApp?: boolean }) {
  return (
    <div
      className={`bats ${loop ? 'is-loop' : ''} ${overApp ? 'is-over-app' : ''}`}
      aria-hidden="true"
    >
      {FLOCK.map(([x0, y0, x1, y1, size, delay]) => (
        <svg
          key={`${x1} ${y1}`}
          viewBox="-33 -13 66 24"
          style={
            {
              '--x0': x0,
              '--y0': y0,
              '--x1': x1,
              '--y1': y1,
              '--size': size,
              '--d': `${delay}ms`,
            } as CSSProperties
          }
        >
          <path d={BAT} />
        </svg>
      ))}
    </div>
  );
}
