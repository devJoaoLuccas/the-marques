import type { CSSProperties } from 'react';

export type CaveMood = 'loading' | 'crash' | 'offline' | 'lost';

// Vidros do computador, na mesma posição da pintura.
const SCREENS = [
  '616,261 671,258 671,298 617,302',
  '676,258 734,255 734,297 676,299',
  '618,310 652,308 652,335 618,336',
  '658,307 700,305 700,335 658,335',
  '706,305 736,304 736,333 706,334',
];

// O raio que parte o R ao meio. As duas metades usam o mesmo traço.
const CRACK = '215,396 316,344 330,376 398,312 412,346 505,292';

function Mark({ mood }: { mood: CaveMood }) {
  const picture = <image href="/simbolos/r-512.png" x="245" y="225" width="230" height="230" />;
  if (mood === 'lost') {
    return (
      <text className="scene-404" x="360" y="442" textAnchor="middle">
        404
      </text>
    );
  }
  if (mood !== 'crash') return <g className="scene-mark">{picture}</g>;
  return (
    <>
      <clipPath id="cena-cima">
        <polygon points={`215,150 505,150 ${CRACK.split(' ').reverse().join(' ')}`} />
      </clipPath>
      <clipPath id="cena-baixo">
        <polygon points={`${CRACK} 505,560 215,560`} />
      </clipPath>
      <mask
        id="cena-forma"
        style={{ maskType: 'alpha' }}
        maskUnits="userSpaceOnUse"
        x="245"
        y="225"
        width="230"
        height="230"
      >
        {picture}
      </mask>
      {(['cima', 'baixo'] as const).map((half) => (
        <g key={half} className={`scene-half is-${half}`}>
          <g clipPath={`url(#cena-${half})`}>
            {picture}
            <polyline className="scene-crack" points={CRACK} mask="url(#cena-forma)" />
          </g>
        </g>
      ))}
      <g className="scene-sparks">
        <path d="M268 372l-20-6 5-9-22-8" />
        <path d="M452 338l20 3-3 9 22 5" />
      </g>
    </>
  );
}

/** A batcaverna fora do login. O humor muda a luz, o computador e o que está na plataforma. */
export function CaveScene({ mood }: { mood: CaveMood }) {
  return (
    <svg
      className={`cave scene is-${mood}`}
      viewBox="0 0 1180 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="cena-brilho">
          <stop offset="0" stopColor="var(--scene-light)" stopOpacity=".6" />
          <stop offset=".5" stopColor="var(--scene-light)" stopOpacity=".18" />
          <stop offset="1" stopColor="var(--scene-light)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cena-feixe" x2="0" y2="1">
          <stop offset="0" stopColor="var(--scene-light)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--scene-light)" stopOpacity=".42" />
        </linearGradient>
        <filter id="cena-suave" x="-20%" y="-10%" width="140%" height="120%">
          <feGaussianBlur stdDeviation="13" />
        </filter>
      </defs>
      <image
        className="scene-paint"
        href="/caverna/fundo.webp"
        width="1180"
        height="800"
        preserveAspectRatio="none"
      />
      <g className="scene-screens">
        {SCREENS.map((points, i) => (
          <polygon
            key={points}
            points={points}
            style={{ '--d': `${i * 220}ms` } as CSSProperties}
          />
        ))}
      </g>
      <g className="scene-glow" fill="url(#cena-brilho)">
        <ellipse cx="676" cy="298" rx="190" ry="130" />
        <ellipse cx="360" cy="330" rx="380" ry="330" />
        <ellipse cx="380" cy="612" rx="300" ry="66" />
      </g>
      <path
        className="scene-beam"
        d="M300-20h120l110 640H190z"
        fill="url(#cena-feixe)"
        filter="url(#cena-suave)"
      />
      <Mark mood={mood} />
    </svg>
  );
}
