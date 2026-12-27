import type { ReactNode } from 'react';

/*
 * Cenas desenhadas para o app, no clima da animação: silhueta escura contra um céu de cor cheia.
 * O fundo faz parte do desenho, e por isso ele se lê igual nos temas claro e escuro.
 */
const INK = '#0b0e14';
const LIGHT = '#ffd84a';
const PALE = '#f8f1e1';

interface CategoryIconInfo {
  name: string;
  sky: string;
  scene: ReactNode;
}

const mirrored = (shape: ReactNode) => (
  <>
    {shape}
    <g transform="matrix(-1 0 0 1 48 0)">{shape}</g>
  </>
);

const ICONS = {
  casa: {
    name: 'Casa',
    sky: '#d9483b',
    scene: (
      <>
        <circle cx="35" cy="14" r="10" fill="#ffb063" />
        <path
          fill={INK}
          d="M0 48V41Q12 37 24 37T48 41V48ZM7 40V23L12 11L17 23V26H19V22L24 14L29 22V26H31V23L36 11L41 23V40Z"
        />
        <path
          fill={LIGHT}
          d="M10 26h4v6h-4zM34 26h4v6h-4zM21 40V33a3 3 0 0 1 6 0V40zM22 22h4v4h-4z"
        />
      </>
    ),
  },
  carro: {
    name: 'Carro',
    sky: '#3f86c6',
    scene: (
      <>
        <circle cx="24" cy="21" r="17" fill="#a9d6f2" />
        <path fill={INK} d="M0 39H48V48H0Z" />
        <path fill={INK} d="M1 35V30Q2 27 8 26L20 24Q23 17 29 17Q34 17 36 23L47 11L45 35Z" />
        <path fill={LIGHT} d="M23.5 23.5Q25.5 19.5 29.5 19.5V23.5ZM1 30h6v2.5H1z" />
        <g fill={INK} stroke={PALE} strokeWidth="2.5">
          <circle cx="12" cy="36" r="5.5" />
          <circle cx="37" cy="36" r="5.5" />
        </g>
      </>
    ),
  },
  pessoal: {
    name: 'Pessoal',
    sky: '#2f9d63',
    scene: (
      <>
        <circle cx="24" cy="24" r="18" fill="#f5c518" />
        <path
          fill={INK}
          d="M3 16Q14 11 24 18Q34 11 45 16Q47 33 35 34Q28 34 24 27Q20 34 13 34Q1 33 3 16Z"
        />
        {mirrored(<path fill={PALE} d="M9 21Q17 19 20 26Q12 29 9 21Z" />)}
      </>
    ),
  },
  trabalho: {
    name: 'Trabalho',
    sky: '#e08a2e',
    scene: (
      <>
        <path fill="#ffd08a" d="M24 14L-4 -4H14ZM24 14L52 -4H34Z" />
        <path
          fill={INK}
          d="M0 48V29H9V48ZM39 48V25H48V48ZM12 48V22H16V14H20V8H23V2H25V8H28V14H32V22H36V48Z"
        />
        <path
          fill={LIGHT}
          d="M22.5 13h3v30h-3zM16.5 26h3v17h-3zM28.5 26h3v17h-3zM3 33h3v4H3zM42 30h3v4h-3z"
        />
      </>
    ),
  },
  financeiro: {
    name: 'Financeiro',
    sky: '#3d9a6a',
    scene: (
      <>
        <circle cx="24" cy="24" r="18" fill="#f5c518" stroke={INK} strokeWidth="3" />
        <path fill={INK} d="M26 6L22 14L27 20L22 27L27 34L23 42A18 18 0 0 0 26 6Z" />
        <path
          fill="none"
          stroke={INK}
          strokeWidth="3"
          d="M20 16.500Q11 15 11 20T16 24.500T20 29T11 31.500M15.5 12V36"
        />
        <path stroke="#f5c518" strokeWidth="2.5" d="M31 13L38 20M30 21L39 30M30 30L35 35" />
      </>
    ),
  },
  casal: {
    name: 'Casal',
    sky: '#8d5fd0',
    scene: (
      <>
        <circle cx="24" cy="21" r="18" fill="#f7cfe0" />
        <path
          fill={INK}
          d="M1 48Q2 38 10 35Q8 32 8 27V9L13 18H19L24 9V27Q24 32 22 35Q28 37 28 48Z"
        />
        <path
          fill={INK}
          d="M24 48Q25 41 31 38Q27 35 27 29V19L32 24H38L43 19V29Q43 35 39 38Q46 41 47 48Z"
        />
        <path
          fill={PALE}
          d="M10.5 24L15 26.500L11.5 28ZM21.5 24L17 26.500L20.5 28ZM29.5 28L34 30.500L30.5 32ZM40.5 28L36 30.500L39.5 32Z"
        />
        <path
          fill="#d3203f"
          d="M34 16L28.5 10.500A3.3 3.3 0 0 1 34 6.500A3.3 3.3 0 0 1 39.5 10.500Z"
        />
      </>
    ),
  },
  saude: {
    name: 'Saúde',
    sky: '#35a5a5',
    scene: (
      <>
        <circle cx="24" cy="26" r="18" fill="#b5ebe3" />
        <path fill={INK} d="M16 4H32V9H30V18L41 37Q43 44 36 44H12Q5 44 7 37L18 18V9H16Z" />
        <path
          fill="#5fd38a"
          d="M16.5 27H31.500L37 37.500Q38 40.5 35 40.500H13Q10 40.5 11 37.500Z"
        />
        <path fill={PALE} d="M22 28h4v4h4v4h-4v4h-4v-4h-4v-4h4z" />
      </>
    ),
  },
  estudos: {
    name: 'Estudos',
    sky: '#6aa53c',
    scene: (
      <>
        <circle cx="24" cy="22" r="18" fill="#d3eb9c" />
        <path fill={INK} d="M2 13Q14 8 24 15Q34 8 46 13V40Q34 35 24 42Q14 35 2 40Z" />
        <path
          fill="none"
          stroke={PALE}
          strokeWidth="2.5"
          d="M24 18V38M7 19Q13 17 19 20M7 26Q13 24 19 27M7 33Q13 31 19 34"
        />
        <path
          fill="none"
          stroke="#8ee04e"
          strokeWidth="3.5"
          d="M30.5 21Q31 16.5 35.5 16.500T40 21Q40 24 35.5 25.500V28.5"
        />
        <circle cx="35.5" cy="33" r="2.2" fill="#8ee04e" />
      </>
    ),
  },
  compras: {
    name: 'Compras',
    sky: '#a457c9',
    scene: (
      <>
        <circle cx="24" cy="22" r="18" fill="#c9efa0" />
        <path fill="none" stroke={INK} strokeWidth="3.5" d="M16 18V13a8 8 0 0 1 16 0V18" />
        <path fill={INK} d="M8 16H40L44 45H4Z" />
        <path fill="#d3203f" d="M9 24Q24 31 39 24Q38 41 24 41T9 24Z" />
        <path fill={PALE} d="M12.5 28Q24 33 35.5 28Q33 37.5 24 37.500T12.5 28Z" />
        <path stroke={INK} strokeWidth="1.5" d="M18.5 29V37M24 30V38M29.5 29V37" />
      </>
    ),
  },
  lazer: {
    name: 'Lazer',
    sky: '#d43a50',
    scene: (
      <>
        <circle cx="24" cy="24" r="19" fill="#ff9c8f" />
        <rect x="8" y="9" width="21" height="30" rx="3" fill={INK} transform="rotate(-14 18 24)" />
        <g transform="rotate(10 30 25)">
          <rect
            x="18"
            y="8"
            width="23"
            height="33"
            rx="3"
            fill={PALE}
            stroke={INK}
            strokeWidth="2.5"
          />
          <path fill="#d3203f" d="M29.5 12L35 19.500L29.5 27L24 19.500Z" />
          <path fill={INK} d="M29.5 22L35 29.500L29.5 37L24 29.500Z" />
        </g>
      </>
    ),
  },
  viagem: {
    name: 'Viagem',
    sky: '#4a68c4',
    scene: (
      <>
        <circle cx="31" cy="18" r="14" fill="#c3d4fb" />
        <g transform="translate(24 24) rotate(35) scale(0.82) translate(-24 -23)">
          <path
            fill={INK}
            d="M24 1L28 13Q40 17 48 33Q41 30 37 34Q32 31 28 35L31 45L24 41L17 45L20 35Q16 31 11 34Q7 30 0 33Q8 17 20 13Z"
          />
          <path fill={LIGHT} d="M24 8L26 17Q24 20 22 17Z" />
        </g>
      </>
    ),
  },
  alimentacao: {
    name: 'Alimentação',
    sky: '#b7792f',
    scene: (
      <>
        <circle cx="24" cy="23" r="18" fill="#f6dca4" />
        <circle cx="24" cy="10" r="3.5" fill={INK} />
        <path fill={INK} d="M6 33A18 20 0 0 1 42 33ZM2 35H46Q45 41 39 41H9Q3 41 2 35Z" />
        <path fill={PALE} d="M24 25L15 20V31L24 27L33 31V20Z" />
      </>
    ),
  },
} satisfies Record<string, CategoryIconInfo>;

export type CategoryIconId = keyof typeof ICONS;

/** O nome e o desenho de cada ícone de categoria. */
export const CATEGORY_ICONS: Record<CategoryIconId, CategoryIconInfo> = ICONS;
export const CATEGORY_ICON_IDS = Object.keys(ICONS) as CategoryIconId[];
