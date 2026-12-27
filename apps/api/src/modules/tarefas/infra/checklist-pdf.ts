import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import type { PrintedChecklist } from '../application/ports.js';
import {
  city,
  COLOR,
  COLUMN,
  columns,
  emblem,
  MIDDLE,
  night,
  PAGE,
  photo,
  shape,
  stepped,
  TONES,
  type Doc,
  type Tone,
} from './checklist-art.js';

const asset = (name: string) =>
  fileURLToPath(new URL(`../../../../assets/pdf/${name}`, import.meta.url));

/** A imagem escolhida por quem usa o app. Fica fora do Git; sem ela, sai a cidade desenhada. */
const PHOTO = asset('fotos/cidade.jpg');

/** O quadro dos itens: claro, para imprimir e marcar à caneta, ou escuro, como as telas do app. */
const PAPERS = {
  light: { fill: '#f6f1e3', text: '#14161f', muted: '#5d5a52', line: '#cfc6ae', name: '#8a5f10' },
  dark: { fill: '#121721', text: '#f1f5f9', muted: '#8d9bb1', line: '#2a3448', name: '#38bdf8' },
};
export type Paper = keyof typeof PAPERS;
type Ink = (typeof PAPERS)[Paper];

const PANEL = { left: COLUMN + 16, right: PAGE.width - COLUMN - 16, bottom: PAGE.height - 44 };
const LEFT = PANEL.left + 26;
const RIGHT = PANEL.right - 26;
/** Até onde vão os itens. Abaixo fica o emblema. */
const LAST = PANEL.bottom - 30;

/** A lista de uma tarefa para imprimir. */
export async function checklistPdf(
  asked: PrintedChecklist,
  paper: Paper = 'light',
): Promise<Buffer> {
  const list = printable(asked);
  const ink = PAPERS[paper];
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

  const hasPhoto = existsSync(PHOTO);
  const tone = hasPhoto ? TONES.photo : TONES.drawing;
  night(doc);
  if (hasPhoto) photo(doc, PHOTO);
  else city(doc);
  const top = title(doc, list.title);
  // Sobre a imagem, as gárgulas esconderiam a cidade.
  columns(doc, 214, tone, !hasPhoto);
  panel(doc, ink, top);
  let y = facts(doc, ink, list.facts, top + 22);
  for (const item of list.items) {
    const height = rowHeight(doc, item.text);
    if (y + height > LAST) {
      doc.addPage();
      y = nextPage(doc, ink, tone, list.title);
    }
    row(doc, ink, item, y, height);
    y += height;
  }
  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page += 1) {
    doc.switchToPage(page);
    foot(doc, page + 1, count);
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

/** Letreiro amarelo com contorno preto, como os do app. Devolve onde o quadro começa. */
function title(doc: Doc, text: string): number {
  const shown = text.toLocaleUpperCase('pt-BR');
  const width = 420;
  const options = { width, align: 'center', characterSpacing: 1.2, lineGap: -4 } as const;
  doc.font('display');
  const size = [46, 38, 31, 25].find(
    (each) => doc.fontSize(each).heightOfString(shown, options) <= each * 3.1,
  );
  doc.fontSize(size ?? 20);
  const height = Math.min(
    doc.heightOfString(shown, options),
    3 * (doc.currentLineHeight(true) - 4),
  );
  const top = Math.max(226, 300 - height);
  // Com a altura exata, o pdfkit corta a última linha.
  const place = { ...options, height: height + 8, ellipsis: true };
  const x = MIDDLE - width / 2;
  doc.lineJoin('round').strokeColor(COLOR.black);
  doc.lineWidth(11).text(shown, x + 2, top + 3, { ...place, stroke: true });
  doc.fillColor(COLOR.red).text(shown, x + 2.5, top + 3, place);
  doc.lineWidth(4).text(shown, x, top, { ...place, stroke: true });
  doc.fillColor('#ffdf00').text(shown, x, top, place);
  doc.lineJoin('miter');
  return top + height + 14;
}

/** O quadro dos itens, com moldura dupla. */
function panel(doc: Doc, ink: Ink, top: number) {
  const { left, right, bottom } = PANEL;
  stepped(doc, left - 5, top - 5, right + 5, bottom + 5).fill(COLOR.black);
  stepped(doc, left - 5, top - 5, right + 5, bottom + 5)
    .lineWidth(1.8)
    .stroke(COLOR.brass);
  stepped(doc, left, top, right, bottom).fill(ink.fill);
  stepped(doc, left + 5, top + 5, right - 5, bottom - 5)
    .lineWidth(0.6)
    .stroke(COLOR.brass);
}

function facts(doc: Doc, ink: Ink, all: PrintedChecklist['facts'], y: number): number {
  const width = (RIGHT - LEFT) / all.length;
  all.forEach(({ name, value }, index) => {
    const x = LEFT + index * width;
    // A barra inclinada que abre os títulos do app.
    shape(doc, [
      [x + 3, y],
      [x + 13, y],
      [x + 10, y + 7],
      [x, y + 7],
    ]).fill([COLOR.blue, COLOR.red, COLOR.gold][index % 3] ?? COLOR.blue);
    doc.font('strong').fontSize(9).fillColor(ink.name);
    doc.text(name, x + 18, y - 2, { width: width - 24 });
    doc.font('strong').fontSize(13).fillColor(ink.text);
    doc.text(value, x, y + 12, { width: width - 12, height: 17, ellipsis: true });
  });
  divider(doc, y + 40);
  return y + 48;
}

/** Linha de Art Déco: três traços que terminam em um losango. */
function divider(doc: Doc, y: number) {
  for (const side of [-1, 1]) {
    for (const [offset, reach, weight] of [
      [-2.5, 120, 0.6],
      [0, RIGHT - MIDDLE, 1.2],
      [2.5, 120, 0.6],
    ] as const) {
      doc
        .moveTo(MIDDLE + side * 11, y + offset)
        .lineTo(MIDDLE + side * reach, y + offset)
        .lineWidth(weight)
        .stroke(COLOR.brass);
    }
  }
  shape(doc, [
    [MIDDLE, y - 6],
    [MIDDLE + 6, y],
    [MIDDLE, y + 6],
    [MIDDLE - 6, y],
  ]).fill(COLOR.brass);
}

const TEXT_X = LEFT + 28;
const QUANTITY = 96;
const TEXT_WIDTH = RIGHT - TEXT_X - QUANTITY - 10;

const rowHeight = (doc: Doc, text: string) =>
  Math.max(28, doc.font('text').fontSize(12.5).heightOfString(text, { width: TEXT_WIDTH }) + 13);

function row(
  doc: Doc,
  ink: Ink,
  { text, quantity, done }: PrintedChecklist['items'][number],
  y: number,
  height: number,
) {
  const box = y + 6;
  // Caixa em losango cortado, como um vitral.
  const cut = 4;
  const corners = shape(doc, [
    [LEFT + cut, box],
    [LEFT + 16 - cut, box],
    [LEFT + 16, box + cut],
    [LEFT + 16, box + 16 - cut],
    [LEFT + 16 - cut, box + 16],
    [LEFT + cut, box + 16],
    [LEFT, box + 16 - cut],
    [LEFT, box + cut],
  ]).lineWidth(1.4);
  if (done) {
    corners.fillAndStroke(COLOR.night, COLOR.brass);
    doc
      .moveTo(LEFT + 4, box + 8.2)
      .lineTo(LEFT + 7, box + 11.4)
      .lineTo(LEFT + 12.2, box + 4.6)
      .lineWidth(2)
      .stroke(COLOR.gold);
  } else {
    corners.stroke(ink.text);
  }
  const color = done ? ink.muted : ink.text;
  doc.font('text').fontSize(12.5).fillColor(color);
  doc.text(text, TEXT_X, y + 6, { width: TEXT_WIDTH });
  if (quantity) {
    doc.font('strong').fontSize(12.5).fillColor(color);
    doc.text(quantity, RIGHT - QUANTITY, y + 6, {
      width: QUANTITY,
      align: 'right',
      height: 16,
      ellipsis: true,
    });
  }
  doc
    .moveTo(TEXT_X, y + height - 1)
    .lineTo(RIGHT, y + height - 1)
    .lineWidth(0.6)
    .stroke(ink.line);
}

/** As outras páginas: só as colunas e um quadro mais alto. */
function nextPage(doc: Doc, ink: Ink, tone: Tone, text: string): number {
  night(doc);
  const glow = doc.linearGradient(0, 0, 0, 200);
  glow.stop(0, tone.glow).stop(1, COLOR.black);
  doc.rect(0, 0, PAGE.width, 200).fill(glow);
  columns(doc, 98, tone);
  doc.font('display').fontSize(20).fillColor('#ffdf00');
  doc.text(text.toLocaleUpperCase('pt-BR'), 90, 40, {
    width: PAGE.width - 180,
    height: 26,
    align: 'center',
    characterSpacing: 1,
    ellipsis: true,
  });
  panel(doc, ink, 84);
  return 104;
}

function foot(doc: Doc, page: number, pages: number) {
  emblem(doc, asset('r-512.png'), PANEL.bottom);
  doc.font('strong').fontSize(8).fillColor('#8d9bb1');
  const y = PANEL.bottom + 16;
  const options = { width: 150, characterSpacing: 1.4 };
  doc.text('THE MARQUES', PANEL.left + 6, y, options);
  if (pages > 1) {
    doc.text(`${page} DE ${pages}`, PANEL.right - 156, y, { ...options, align: 'right' });
  }
}
