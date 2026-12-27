import type PDFDocument from 'pdfkit';

export type Doc = InstanceType<typeof PDFDocument>;
export type Point = readonly [x: number, y: number];

export const PAGE = { width: 595.28, height: 841.89 };
const { width: WIDTH, height: HEIGHT } = PAGE;
export const MIDDLE = WIDTH / 2;
/** Onde a cidade toca o chão, atrás do título. */
const GROUND = 300;
/** Largura das colunas dos lados. */
export const COLUMN = 38;

export const COLOR = {
  black: '#04050a',
  night: '#0b0e14',
  gold: '#f5c518',
  brass: '#b8892b',
  blue: '#38bdf8',
  red: '#e11d48',
  green: '#059669',
  rim: '#5b6ff0',
};

/** As cores do que fica em volta da cidade, para combinar com ela. */
export const TONES = {
  drawing: { rim: COLOR.rim, stone: '#12142c', edge: '#2b3178', glow: '#3c2f86' },
  photo: { rim: '#d01f2c', stone: '#1c080b', edge: '#6d1118', glow: '#6d1118' },
};
export type Tone = (typeof TONES)[keyof typeof TONES];

export const shape = (doc: Doc, points: Point[]) => doc.polygon(...points.map(([x, y]) => [x, y]));

/** Desenha dos dois lados da página, como em um espelho. */
function bothSides(doc: Doc, draw: () => void) {
  draw();
  doc.save().translate(WIDTH, 0).scale(-1, 1);
  draw();
  doc.restore();
}

/** Contorno de Art Déco, com os cantos em degraus. */
export function stepped(doc: Doc, left: number, top: number, right: number, bottom: number) {
  const step = 8;
  const half: Point[] = [
    [left + 2 * step, top],
    [left + 2 * step, top + step],
    [left + step, top + step],
    [left + step, top + 2 * step],
    [left, top + 2 * step],
    [left, bottom - 2 * step],
    [left + step, bottom - 2 * step],
    [left + step, bottom - step],
    [left + 2 * step, bottom - step],
    [left + 2 * step, bottom],
  ];
  return shape(doc, [...half, ...half.map(([x, y]): Point => [left + right - x, y]).reverse()]);
}

export function night(doc: Doc) {
  doc.rect(-2, -2, WIDTH + 4, HEIGHT + 4).fill(COLOR.black);
}

/** O alto da primeira página: a cidade à noite, vista de baixo. */
export function city(doc: Doc) {
  const sky = doc.linearGradient(0, 0, 0, GROUND);
  sky.stop(0, '#05060f').stop(0.3, '#14153d').stop(0.5, '#3c2f86').stop(0.72, '#a3224f');
  sky.stop(0.9, '#f0643c');
  doc.rect(0, 0, WIDTH, GROUND).fill(sky);
  moon(doc);
  clouds(doc);
  for (const each of FAR) tower(doc, each, '#1d1a52', '#4a3f9e');
  searchlights(doc);
  for (const each of NEAR) {
    tower(doc, each, '#070814', COLOR.rim);
    windows(doc, each);
  }
  cathedral(doc);
  fadeToBlack(doc);
  bats(doc);
}

/** O alto da página com uma imagem no lugar do desenho. */
export function photo(doc: Doc, picture: string) {
  doc.save().rect(0, 0, WIDTH, GROUND).clip();
  // Um pouco maior que a página, para a borda da imagem ficar de fora.
  doc.image(picture, -10, -6, { height: GROUND + 30 });
  doc.restore();
  fadeToBlack(doc);
}

/** A cidade some no escuro, onde entram o título e a lista. */
function fadeToBlack(doc: Doc) {
  const dark = doc.linearGradient(0, GROUND - 74, 0, GROUND);
  dark.stop(0, COLOR.black, 0).stop(0.75, COLOR.black, 0.92).stop(1, COLOR.black, 1);
  doc.rect(0, GROUND - 74, WIDTH, 75).fill(dark);
}

function moon(doc: Doc) {
  const glow = doc.radialGradient(MIDDLE, 118, 60, MIDDLE, 118, 170);
  glow.stop(0, '#cdd6ff', 0.55).stop(1, '#6f7cf0', 0);
  doc.circle(MIDDLE, 118, 170).fill(glow);
  const face = doc.linearGradient(0, 30, 0, 206);
  face.stop(0, '#fffbe6').stop(1, '#f2c96b');
  doc.circle(MIDDLE, 118, 88).fill(face);
}

/** Nuvens em lascas, como os cenários pintados do expressionismo. */
function clouds(doc: Doc) {
  const shards: [Point[], number][] = [
    [
      [
        [0, 60],
        [150, 72],
        [262, 96],
        [120, 92],
        [0, 88],
      ],
      0.6,
    ],
    [
      [
        [0, 118],
        [96, 116],
        [214, 142],
        [80, 140],
        [0, 146],
      ],
      0.5,
    ],
    [
      [
        [595, 40],
        [470, 58],
        [352, 78],
        [480, 80],
        [595, 70],
      ],
      0.6,
    ],
    [
      [
        [595, 104],
        [500, 112],
        [336, 156],
        [470, 142],
        [595, 140],
      ],
      0.55,
    ],
    [
      [
        [210, 164],
        [300, 150],
        [402, 170],
        [310, 172],
      ],
      0.45,
    ],
  ];
  for (const [points, opacity] of shards) {
    shape(doc, points).fillOpacity(opacity).fill('#0a0b22');
  }
  doc.fillOpacity(1);
}

function searchlights(doc: Doc) {
  bothSides(doc, () => {
    const beam = doc.linearGradient(110, GROUND, 214, -20);
    beam.stop(0, '#fff3c4', 0.5).stop(0.5, '#fff3c4', 0.14).stop(1, '#fff3c4', 0);
    shape(doc, [
      [106, GROUND],
      [150, -20],
      [214, -20],
      [116, GROUND],
    ]).fill(beam);
  });
}

/** Posição, largura, altura e o quanto o topo sai do prumo. */
type Tower = [x: number, width: number, height: number, lean: number];
const FAR: Tower[] = [
  [38, 52, 188, 34],
  [104, 44, 226, -26],
  [156, 46, 160, 30],
  [390, 46, 172, -32],
  [446, 46, 232, 28],
  [504, 52, 180, -36],
];
const NEAR: Tower[] = [
  [22, 62, 150, -30],
  [78, 54, 196, 40],
  [140, 56, 128, -34],
  [398, 56, 134, 36],
  [462, 54, 202, -42],
  [514, 62, 146, 28],
];

/** Prédio torto, com recuos de Art Déco, agulha gótica e um lado cortado pela luz. */
function tower(doc: Doc, [x, width, height, lean]: Tower, dark: string, lit: string) {
  const at = (across: number, up: number): Point => [
    x + across * width + lean * up * up,
    GROUND - up * height,
  ];
  const left: Point[] = [
    at(-0.06, 0),
    at(0.02, 0.5),
    at(0.05, 0.62),
    at(0.09, 0.5),
    at(0.17, 0.52),
    at(0.2, 0.74),
    at(0.24, 0.84),
    at(0.28, 0.74),
    at(0.35, 0.76),
    at(0.38, 0.9),
    at(0.45, 0.92),
    at(0.5, 1.22),
  ];
  const right: Point[] = [
    at(0.56, 0.92),
    at(0.63, 0.9),
    at(0.67, 0.75),
    at(0.73, 0.73),
    at(0.77, 0.83),
    at(0.81, 0.72),
    at(0.85, 0.5),
    at(0.93, 0.49),
    at(0.97, 0.6),
    at(1, 0.48),
    at(1.08, 0),
  ];
  shape(doc, [...left, ...right]).fill(dark);
  // A luz vem da lua: ilumina o lado virado para o meio.
  const facing = x + width / 2 < MIDDLE;
  const edge = facing ? right : [...left].reverse();
  const light = doc.linearGradient(0, GROUND - height * 1.2, 0, GROUND - height * 0.1);
  light.stop(0, lit, 0.95).stop(1, lit, 0);
  shape(doc, [
    at(0.5, 1.22),
    ...edge,
    at(facing ? 0.9 : 0.1, 0),
    at(facing ? 0.8 : 0.2, 0.46),
    at(facing ? 0.62 : 0.38, 0.7),
    at(facing ? 0.54 : 0.46, 0.9),
  ]).fill(light);
}

function windows(doc: Doc, [x, width, height, lean]: Tower) {
  for (let level = 0; level < 5; level += 1) {
    for (let column = 0; column < 4; column += 1) {
      // Sempre as mesmas acesas: o mesmo arquivo sai igual toda vez.
      if ((level * 7 + column * 5 + Math.round(x)) % 3 !== 0) continue;
      const up = 0.3 + level * 0.085;
      if (up > 0.5 && (column === 0 || column === 3)) continue;
      const left = x + width * (0.2 + column * 0.17) + lean * up * up;
      const foot = GROUND - height * up;
      shape(doc, [
        [left, foot],
        [left + 0.5, foot - 7],
        [left + 2, foot - 10],
        [left + 3.5, foot - 7],
        [left + 4, foot],
      ]).fill(COLOR.gold);
    }
  }
}

/** Um arco ogival de vidro aceso. */
function lancet(doc: Doc, x: number, foot: number, width: number, height: number) {
  const [left, right] = [x - width / 2, x + width / 2];
  doc
    .moveTo(left, foot)
    .lineTo(left, foot - height * 0.62)
    .quadraticCurveTo(left, foot - height * 0.88, x, foot - height)
    .quadraticCurveTo(right, foot - height * 0.88, right, foot - height * 0.62)
    .lineTo(right, foot)
    .closePath()
    .fill(COLOR.gold);
}

/** A torre do meio, contra a lua: a única no prumo. */
function cathedral(doc: Doc) {
  const half: Point[] = [
    [MIDDLE - 92, GROUND],
    [MIDDLE - 84, 214],
    [MIDDLE - 80, 190],
    [MIDDLE - 76, 212],
    [MIDDLE - 66, 208],
    [MIDDLE - 62, 168],
    [MIDDLE - 57, 138],
    [MIDDLE - 52, 166],
    [MIDDLE - 44, 164],
    [MIDDLE - 40, 118],
    [MIDDLE - 35, 88],
    [MIDDLE - 30, 116],
    [MIDDLE - 22, 114],
    [MIDDLE - 19, 84],
    [MIDDLE - 9, 80],
    [MIDDLE - 7, 62],
    [MIDDLE - 2, 58],
    [MIDDLE, 14],
  ];
  const flipped = half.map(([x, y]): Point => [WIDTH - x, y]).reverse();
  shape(doc, [...half, ...flipped]).fill(COLOR.black);
  bothSides(doc, () => {
    // Nervuras que sobem até cada recuo.
    for (const [x, from, to] of [
      [82, 280, 218],
      [68, 280, 212],
      [60, 250, 172],
      [46, 250, 170],
      [38, 210, 122],
      [25, 210, 120],
      [16, 190, 90],
    ] as const) {
      doc.moveTo(MIDDLE - x, from).lineTo(MIDDLE - x + 2, to);
      doc.lineWidth(0.7).stroke(COLOR.brass);
    }
    lancet(doc, MIDDLE - 56, 222, 6, 38);
    lancet(doc, MIDDLE - 32, 196, 6, 46);
    lancet(doc, MIDDLE - 74, 250, 5, 26);
    // Arcobotantes.
    doc.moveTo(MIDDLE - 84, 236).quadraticCurveTo(MIDDLE - 108, 238, MIDDLE - 118, GROUND);
    doc.lineWidth(4).stroke(COLOR.black);
  });
  lancet(doc, MIDDLE, 206, 17, 88);
  doc.lineWidth(1.6).moveTo(MIDDLE, 206).lineTo(MIDDLE, 122).stroke(COLOR.black);
  for (const y of [146, 166, 186]) {
    doc
      .moveTo(MIDDLE - 9, y)
      .lineTo(MIDDLE + 9, y)
      .stroke(COLOR.black);
  }
  lancet(doc, MIDDLE, 104, 4, 16);
}

const BAT =
  'M0 0C-3-3-4-6-4-8C-7-5-9-5-12-9C-17-12-24-11-31-6C-26-6-24-3-23 1C-19-2-15-1-13 4C-9 1-4 3 0 9C4 3 9 1 13 4C15-1 19-2 23 1C24-3 26-6 31-6C24-11 17-12 12-9C9-5 7-5 4-8C4-6 3-3 0 0z';

/** A mesma revoada da abertura do app. */
function bats(doc: Doc) {
  for (const [x, y, size, turn] of [
    [222, 62, 0.5, -14],
    [246, 92, 0.32, 8],
    [352, 52, 0.62, 12],
    [380, 84, 0.36, -8],
    [196, 104, 0.28, 16],
    [404, 40, 0.3, 4],
  ] as const) {
    doc.save().translate(x, y).rotate(turn).scale(size).path(BAT).fill(COLOR.black).restore();
  }
}

/** As colunas dos lados, com uma gárgula em cada uma. */
export function columns(doc: Doc, top: number, tone: Tone, guarded = true) {
  bothSides(doc, () => {
    const stone = doc.linearGradient(0, 0, COLUMN, 0);
    stone.stop(0, '#05060d').stop(0.6, tone.stone).stop(0.9, tone.edge).stop(1, '#0a0c1a');
    doc.rect(0, top, COLUMN - 6, HEIGHT - top).fill(stone);
    for (const x of [7, 13, 19, 25]) {
      doc.moveTo(x, top + 34).lineTo(x, HEIGHT - 60);
      doc.lineWidth(1.4).stroke(COLOR.black);
    }
    // Capitel e base em degraus, com friso dourado.
    for (const [y, width, height] of [
      [top, COLUMN + 6, 7],
      [top + 7, COLUMN + 1, 7],
      [top + 14, COLUMN - 3, 12],
      [HEIGHT - 54, COLUMN - 2, 10],
      [HEIGHT - 44, COLUMN + 3, 44],
    ] as const) {
      doc.rect(0, y, width, height).fill('#0a0c18');
      doc.moveTo(0, y).lineTo(width, y).lineWidth(0.9).stroke(COLOR.brass);
    }
    for (const x of [6, 16, 26]) {
      shape(doc, [
        [x, top + 26],
        [x + 5, top + 34],
        [x + 10, top + 26],
      ]).fill(COLOR.brass);
    }
    if (guarded) gargoyle(doc, top, tone.rim);
  });
}

/** Gárgula agachada na ponta da coluna, olhando para o meio. */
function gargoyle(doc: Doc, foot: number, rim: string) {
  doc.save().translate(0, foot).scale(1.18);
  doc
    .path(
      'M-4 0L-4 -58L4 -46L7 -70L14 -49C17 -46 19 -46 21 -49L21 -62L27 -53L33 -63L34 -52L45 -46L43 -43L47 -39L37 -37L32 -33L36 -24L32 -15L40 -5L48 -3L47 0L33 0L27 -9L22 -4L26 0Z',
    )
    .fill(COLOR.black);
  // A luz da cidade pega nas costas da asa, na testa e no braço.
  doc
    .path(
      'M7 -70L14 -49L10 -30L8 -48ZM27 -53L33 -63L34 -52L45 -46L34 -48ZM32 -33L36 -24L32 -15L40 -5L30 -14L32 -24Z',
    )
    .fill(rim);
  shape(doc, [
    [33, -46.5],
    [39, -44.5],
    [34, -44],
  ]).fill(COLOR.gold);
  doc.restore();
}

/** O R do app sobre as faixas da faixa de boas-vindas. */
export function emblem(doc: Doc, picture: string, y: number) {
  bothSides(doc, () => {
    [COLOR.green, COLOR.gold, COLOR.red, COLOR.blue].forEach((color, index) => {
      const x = MIDDLE - 58 + index * 9;
      shape(doc, [
        [x, y - 9],
        [x + 7, y - 9],
        [x + 15, y],
        [x + 7, y + 9],
        [x, y + 9],
        [x + 8, y],
      ]).fill(color);
    });
  });
  shape(doc, [
    [MIDDLE, y - 27],
    [MIDDLE + 27, y],
    [MIDDLE, y + 27],
    [MIDDLE - 27, y],
  ])
    .lineWidth(1.6)
    .fillAndStroke(COLOR.black, COLOR.brass);
  doc.image(picture, MIDDLE - 15, y - 15, { width: 30 });
}
