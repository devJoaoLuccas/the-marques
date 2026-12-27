import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import type { PrintedChecklist } from '../application/ports.js';

type Doc = InstanceType<typeof PDFDocument>;
type Point = readonly [x: number, y: number];

const asset = (name: string) =>
  fileURLToPath(new URL(`../../../../assets/pdf/${name}`, import.meta.url));

const COLOR = {
  ink: '#0b0e14',
  paper: '#ffffff',
  text: '#161a24',
  muted: '#5b6272',
  line: '#d8cfb8',
  gold: '#b8892b',
  lit: '#f5c518',
  white: '#fdf8ea',
  far: '#3a1530',
  middle: '#1e1022',
};
const WIDTH = 595.28;
const HEIGHT = 841.89;
const MIDDLE = WIDTH / 2;
const FRAME = 22;
const LEFT = 58;
const RIGHT = WIDTH - LEFT;
const SCENE = 218;
const NEXT_PAGE_TOP = 104;
const BOTTOM = HEIGHT - 84;

/** A lista de uma tarefa para imprimir. A cidade fica no alto, e os itens, no papel claro. */
export async function checklistPdf(asked: PrintedChecklist): Promise<Buffer> {
  const list = printable(asked);
  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    bufferPages: true,
    lang: 'pt-BR',
    info: { Title: list.title, Creator: 'The Marques' },
  });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  doc.registerFont('display', asset('Anton-Regular.ttf'));
  doc.registerFont('text', asset('Barlow-Medium.ttf'));
  doc.registerFont('strong', asset('Barlow-SemiBold.ttf'));

  paper(doc);
  city(doc);
  let y = facts(doc, list.facts, plaque(doc, list.title));
  for (const item of list.items) {
    const height = rowHeight(doc, item.text);
    if (y + height > BOTTOM) {
      doc.addPage();
      paper(doc);
      y = nextPageHead(doc, list.title);
    }
    row(doc, item, y, height);
    y += height;
  }
  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page += 1) {
    doc.switchToPage(page);
    foot(doc, page + 1, count);
    frame(doc);
  }
  doc.end();
  return finished;
}

/** As fontes do PDF não têm emojis: no lugar deles sairia um quadrado vazio. */
const plain = (text: string) =>
  text
    .replace(
      /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\u20e3/gu,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();

const printable = ({ title, facts, items }: PrintedChecklist): PrintedChecklist => ({
  title: plain(title) || 'Lista',
  facts: facts.map(({ name, value }) => ({ name, value: plain(value) })),
  items: items.map(({ text, quantity, done }) => ({
    text: plain(text),
    quantity: plain(quantity),
    done,
  })),
});

const shape = (doc: Doc, points: Point[]) => doc.polygon(...points.map(([x, y]) => [x, y]));
const mirrored = (points: Point[]): Point[] => points.map(([x, y]) => [WIDTH - x, y]);

function paper(doc: Doc) {
  doc.rect(0, 0, WIDTH, HEIGHT).fill(COLOR.paper);
}

/** Céu em brasa, raios Art Déco e prédios tortos, com as sombras duras do expressionismo. */
function city(doc: Doc) {
  doc.save();
  outline(doc, FRAME, FRAME + SCENE + 40).clip();
  doc.rect(0, 0, WIDTH, FRAME + SCENE).clip();
  const sky = doc.linearGradient(0, FRAME, 0, FRAME + SCENE);
  sky.stop(0, '#070912').stop(0.35, '#1d1230').stop(0.7, '#7a1a2b').stop(1, '#e0582a');
  doc.rect(0, 0, WIDTH, FRAME + SCENE).fill(sky);

  const base = FRAME + SCENE;
  for (let ray = -9; ray <= 9; ray += 1) {
    const angle = (ray * Math.PI) / 21;
    const reach = (spread: number): Point => [
      MIDDLE + Math.sin(angle + spread) * 520,
      base - 30 - Math.cos(angle + spread) * 520,
    ];
    shape(doc, [[MIDDLE, base - 30], reach(-0.035), reach(0.035)])
      .fillOpacity(0.1)
      .fill(COLOR.lit);
  }
  doc.fillOpacity(0.16).circle(438, 92, 47).fill('#ffe9b0');
  doc.fillOpacity(1).circle(438, 92, 39).fill('#ffe9b0');

  const far: Tower[] = [
    [24, 46, 122, 26],
    [88, 38, 150, -20],
    [146, 44, 108, 24],
    [200, 36, 140, -28],
    [352, 40, 132, 27],
    [404, 46, 96, -22],
    [462, 40, 128, 24],
    [524, 44, 112, -26],
  ];
  for (const each of far) tower(doc, each, COLOR.far);
  const near: Tower[] = [
    [18, 52, 88, -24],
    [62, 46, 116, 30],
    [128, 50, 78, -22],
    [172, 46, 102, 26],
    [376, 46, 100, -28],
    [416, 50, 74, 24],
    [486, 46, 118, -32],
    [528, 52, 86, 22],
  ];
  for (const each of near) {
    tower(doc, each, COLOR.middle);
    // O lado sem luz, cortado na diagonal.
    const [x, width, height, slant] = each;
    shape(doc, [
      [x + width * 0.55, base],
      [x + width * 0.5 + slant, base - height],
      [x + width * 0.7 + slant * 0.8, base - height * 0.8],
      [x + width * 0.98 + slant * 0.62, base - height * 0.62],
      [x + width, base],
    ])
      .fillOpacity(0.55)
      .fill(COLOR.ink);
    doc.fillOpacity(1);
    windows(doc, each);
  }
  spire(doc, base);
  doc.restore();
  doc
    .moveTo(FRAME, base)
    .lineTo(WIDTH - FRAME, base)
    .lineWidth(1.6)
    .stroke(COLOR.gold);
}

/** Posição, largura, altura e o quanto o topo sai do prumo. */
type Tower = [x: number, width: number, height: number, lean: number];

/** Prédio com recuos de Art Déco e agulha gótica. */
function tower(doc: Doc, [x, width, height, lean]: Tower, color: string) {
  const base = FRAME + SCENE;
  const at = (across: number, up: number): Point => [
    x + across * width + lean * up,
    base - up * height,
  ];
  shape(doc, [
    at(0, 0),
    at(0.02, 0.62),
    at(0.14, 0.62),
    at(0.16, 0.8),
    at(0.3, 0.8),
    at(0.32, 0.9),
    at(0.44, 0.92),
    at(0.5, 1.22),
    at(0.56, 0.92),
    at(0.68, 0.9),
    at(0.7, 0.8),
    at(0.84, 0.8),
    at(0.86, 0.62),
    at(0.98, 0.62),
    at(1, 0),
  ]).fill(color);
}

function windows(doc: Doc, [x, width, height, lean]: Tower) {
  const base = FRAME + SCENE;
  for (let level = 0; level < 3; level += 1) {
    for (let column = 0; column < 4; column += 1) {
      // Sempre as mesmas acesas: o mesmo arquivo sai igual toda vez.
      if ((level * 5 + column * 3 + Math.round(x)) % 4 === 0) continue;
      const up = 0.24 + level * 0.14;
      const left = x + width * (0.19 + column * 0.18) + lean * up;
      const top = base - height * up;
      shape(doc, [
        [left, top],
        [left + 0.6, top - 6],
        [left + 2, top - 8.5],
        [left + 3.4, top - 6],
        [left + 3.6, top],
      ])
        .fillOpacity(0.85)
        .fill(COLOR.lit);
    }
  }
  doc.fillOpacity(1);
}

/** A torre do centro: a única no prumo, com nervuras de Art Déco e janelas ogivais. */
function spire(doc: Doc, base: number) {
  const half: Point[] = [
    [MIDDLE - 58, base],
    [MIDDLE - 54, base - 74],
    [MIDDLE - 51, base - 90],
    [MIDDLE - 48, base - 74],
    [MIDDLE - 42, base - 74],
    [MIDDLE - 39, base - 112],
    [MIDDLE - 36, base - 130],
    [MIDDLE - 33, base - 112],
    [MIDDLE - 29, base - 112],
    [MIDDLE - 27, base - 146],
    [MIDDLE - 24, base - 162],
    [MIDDLE - 21, base - 146],
    [MIDDLE - 15, base - 146],
    [MIDDLE - 13, base - 170],
    [MIDDLE - 7, base - 170],
    [MIDDLE - 5, base - 181],
    [MIDDLE - 1.5, base - 181],
    [MIDDLE, base - 212],
  ];
  const silhouette = [...half, ...mirrored(half).reverse()];
  shape(doc, silhouette).fill(COLOR.ink);
  shape(doc, silhouette).lineWidth(0.9).stroke(COLOR.gold);
  const ribs: [number, number, number][] = [
    [48, 40, 72],
    [42, 40, 72],
    [33, 40, 108],
    [20, 60, 142],
    [14, 60, 142],
  ];
  for (const [x, from, to] of ribs) {
    for (const side of [-1, 1]) {
      doc
        .moveTo(MIDDLE + side * x * 1.02, base - from)
        .lineTo(MIDDLE + side * x, base - to)
        .lineWidth(0.5)
        .stroke(COLOR.gold);
    }
  }
  const arch = (x: number, up: number, width: number, height: number) => {
    const [left, right, foot] = [MIDDLE + x - width / 2, MIDDLE + x + width / 2, base - up];
    doc
      .moveTo(left, foot)
      .lineTo(left, foot - height * 0.65)
      .quadraticCurveTo(left, foot - height * 0.88, MIDDLE + x, foot - height)
      .quadraticCurveTo(right, foot - height * 0.88, right, foot - height * 0.65)
      .lineTo(right, foot)
      .closePath()
      .fill(COLOR.lit);
  };
  arch(0, 62, 9, 74);
  doc
    .moveTo(MIDDLE, base - 62)
    .lineTo(MIDDLE, base - 132)
    .lineWidth(1)
    .stroke(COLOR.ink);
  for (const up of [80, 98, 114]) {
    doc
      .moveTo(MIDDLE - 5, base - up)
      .lineTo(MIDDLE + 5, base - up)
      .lineWidth(1)
      .stroke(COLOR.ink);
  }
  arch(0, 150, 4, 15);
  for (const x of [-26, 26]) arch(x, 66, 4, 34);
  for (const x of [-38, 38]) arch(x, 44, 3.4, 24);
}

/** Placa escura com o título, sobre o encontro da cidade com o papel. Devolve onde ela termina. */
function plaque(doc: Doc, title: string): number {
  const text = title.toLocaleUpperCase('pt-BR');
  const room = 356;
  doc.font('display');
  const size = [30, 25, 21, 18].find((each) => {
    doc.fontSize(each);
    return doc.heightOfString(text, { width: room, characterSpacing: 1 }) <= each * 3.2;
  });
  doc.fontSize(size ?? 15);
  const options = { width: room, characterSpacing: 1, align: 'center', lineGap: -2 } as const;
  const lines = Math.min(doc.heightOfString(text, options), doc.currentLineHeight(true) * 3);
  const height = Math.max(58, lines + 28);
  const top = FRAME + SCENE - 32;
  const edge = (inset: number): Point[] => {
    const left: Point[] = [
      [LEFT + 34 + inset, top + inset],
      [LEFT + 34 + inset, top + 9 + inset * 0.6],
      [LEFT + 22 + inset, top + 9 + inset * 0.6],
      [LEFT + 22 + inset, top + 18 + inset * 0.3],
      [LEFT + 10 + inset * 1.6, top + height / 2],
      [LEFT + 22 + inset, top + height - 18 - inset * 0.3],
      [LEFT + 22 + inset, top + height - 9 - inset * 0.6],
      [LEFT + 34 + inset, top + height - 9 - inset * 0.6],
      [LEFT + 34 + inset, top + height - inset],
    ];
    return [...left, ...mirrored(left).reverse()];
  };
  shape(doc, edge(0)).fill(COLOR.ink);
  shape(doc, edge(0)).lineWidth(1.6).stroke(COLOR.gold);
  shape(doc, edge(5)).lineWidth(0.6).stroke(COLOR.gold);
  doc.fillColor(COLOR.white).text(text, MIDDLE - room / 2, top + (height - lines) / 2 + 1, {
    ...options,
    // Com a altura exata, o pdfkit corta a última linha.
    height: lines + 8,
    ellipsis: true,
  });
  return top + height;
}

function facts(doc: Doc, all: PrintedChecklist['facts'], top: number): number {
  const y = top + 20;
  const width = (RIGHT - LEFT) / all.length;
  all.forEach(({ name, value }, index) => {
    const x = LEFT + index * width;
    const options = { width: width - 16, align: 'center' } as const;
    doc.font('strong').fontSize(7.5).fillColor(COLOR.gold);
    doc.text(name.toLocaleUpperCase('pt-BR'), x + 8, y, { ...options, characterSpacing: 1.6 });
    doc.font('strong').fontSize(11).fillColor(COLOR.text);
    doc.text(value, x + 8, y + 12, { ...options, height: 14, ellipsis: true });
    if (index > 0) {
      doc
        .moveTo(x, y)
        .lineTo(x, y + 24)
        .lineWidth(0.6)
        .stroke(COLOR.gold);
    }
  });
  divider(doc, y + 40);
  return y + 52;
}

/** Losango com linhas que afinam em degraus. */
function divider(doc: Doc, y: number) {
  for (const [offset, reach, weight] of [
    [0, 190, 1],
    [3, 130, 0.6],
    [-3, 130, 0.6],
  ] as const) {
    for (const side of [-1, 1]) {
      doc
        .moveTo(MIDDLE + side * 12, y + offset)
        .lineTo(MIDDLE + side * reach, y + offset)
        .lineWidth(weight)
        .stroke(COLOR.gold);
    }
  }
  shape(doc, [
    [MIDDLE, y - 6],
    [MIDDLE + 6, y],
    [MIDDLE, y + 6],
    [MIDDLE - 6, y],
  ]).fill(COLOR.ink);
}

const TEXT_X = LEFT + 28;
const QUANTITY = 96;
const TEXT_WIDTH = RIGHT - TEXT_X - QUANTITY - 10;

const rowHeight = (doc: Doc, text: string) =>
  Math.max(27, doc.font('text').fontSize(12).heightOfString(text, { width: TEXT_WIDTH }) + 13);

function row(doc: Doc, item: PrintedChecklist['items'][number], y: number, height: number) {
  const { text, quantity, done } = item;
  const box = y + 6;
  // Os cantos cortados repetem a placa do título.
  const cut = (inset: number): Point[] => {
    const [a, b, c, d] = [LEFT + inset, LEFT + 15 - inset, box + inset, box + 15 - inset];
    return [
      [a + 3, c],
      [b - 3, c],
      [b, c + 3],
      [b, d - 3],
      [b - 3, d],
      [a + 3, d],
      [a, d - 3],
      [a, c + 3],
    ];
  };
  if (done) {
    shape(doc, cut(0)).fill(COLOR.ink);
    doc
      .moveTo(LEFT + 3.8, box + 7.8)
      .lineTo(LEFT + 6.6, box + 10.8)
      .lineTo(LEFT + 11.4, box + 4.4)
      .lineWidth(1.7)
      .stroke(COLOR.lit);
  } else {
    shape(doc, cut(0)).lineWidth(1.2).stroke(COLOR.ink);
  }
  const color = done ? COLOR.muted : COLOR.text;
  doc.font('text').fontSize(12).fillColor(color);
  doc.text(text, TEXT_X, y + 6, { width: TEXT_WIDTH });
  if (quantity) {
    doc.font('strong').fontSize(12).fillColor(color);
    doc.text(quantity, RIGHT - QUANTITY, y + 6, {
      width: QUANTITY,
      align: 'right',
      height: 15,
      ellipsis: true,
    });
  }
  doc
    .moveTo(TEXT_X, y + height - 1)
    .lineTo(RIGHT, y + height - 1)
    .lineWidth(0.6)
    .stroke(COLOR.line);
}

function nextPageHead(doc: Doc, title: string): number {
  doc.font('display').fontSize(14).fillColor(COLOR.ink);
  doc.text(title.toLocaleUpperCase('pt-BR'), LEFT, 50, {
    width: RIGHT - LEFT,
    height: 18,
    align: 'center',
    characterSpacing: 1,
    ellipsis: true,
  });
  divider(doc, 84);
  return NEXT_PAGE_TOP;
}

function foot(doc: Doc, page: number, pages: number) {
  const y = HEIGHT - 56;
  doc.image(asset('r-512.png'), MIDDLE - 11, y - 9, { width: 22 });
  for (const side of [-1, 1]) {
    for (const [offset, reach] of [
      [0, 236],
      [4, 150],
    ] as const) {
      doc
        .moveTo(MIDDLE + side * 24, y + 2 + offset)
        .lineTo(MIDDLE + side * reach, y + 2 + offset)
        .lineWidth(0.6)
        .stroke(COLOR.gold);
    }
  }
  doc.font('strong').fontSize(7.5).fillColor(COLOR.muted);
  const options = { width: 160, characterSpacing: 1.4 };
  doc.text('THE MARQUES', LEFT, y + 13, options);
  if (pages > 1)
    doc.text(`${page} DE ${pages}`, RIGHT - 160, y + 13, { ...options, align: 'right' });
}

/** Contorno com os cantos em degraus. */
function outline(doc: Doc, inset: number, bottom = HEIGHT - inset) {
  const step = 9;
  const [a, b, c, d] = [inset, WIDTH - inset, inset, bottom];
  const left: Point[] = [
    [a + 2 * step, c],
    [a + 2 * step, c + step],
    [a + step, c + step],
    [a + step, c + 2 * step],
    [a, c + 2 * step],
    [a, d - 2 * step],
    [a + step, d - 2 * step],
    [a + step, d - step],
    [a + 2 * step, d - step],
    [a + 2 * step, d],
  ];
  return shape(doc, [...left, ...left.map(([x, y]): Point => [a + b - x, y]).reverse()]);
}

function frame(doc: Doc) {
  outline(doc, FRAME).lineWidth(1.8).stroke(COLOR.gold);
  outline(doc, FRAME + 5)
    .lineWidth(0.6)
    .stroke(COLOR.gold);
}
