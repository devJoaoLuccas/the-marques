import { escapeHtml } from '../../../shared/mail/compose.js';
import { mailImageUrl } from '../../../shared/mail/mail-images.js';
import type { MailMessage } from '../../../shared/mail/mailer.js';
import { longDay, type Day } from '../domain/day.js';
import type { Digest, DigestSection } from '../domain/digest.js';

// Leitores de e-mail ignoram folhas de estilo e fontes próprias: tabelas, estilo em cada elemento e
// fontes parecidas do aparelho. Os títulos fixos são imagens, com o mesmo texto como alternativa.
const DISPLAY = "Anton,Impact,'Arial Narrow',sans-serif";
const TEXT = "Barlow,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono',Consolas,Menlo,'Courier New',monospace";
const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const LINE = '#263042';
const CLOSING =
  'Você recebe este resumo uma vez por dia, às 8h, só quando há algo a avisar. Para desligar, abra Ajustes no app.';

const KINDS = {
  hoje: { label: 'Vence hoje', one: 'Vence hoje', color: '#f5c518' },
  vencer: { label: 'A vencer', one: 'A vencer', color: '#38bdf8' },
  atrasadas: { label: 'Atrasadas', one: 'Atrasada', color: '#fb7185' },
} satisfies Record<DigestSection['kind'], { label: string; one: string; color: string }>;
const ORDER = ['hoje', 'vencer', 'atrasadas'] as const;

const more = ({ total, items }: DigestSection) =>
  total > items.length ? [`e mais ${total - items.length}`] : [];

function tile(kind: DigestSection['kind'], total: number): string {
  const { label, one, color } = KINDS[kind];
  const accent = total > 0 ? color : LINE;
  return `<td width="33%" align="center" bgcolor="#121721" style="padding:14px 4px 12px;background:#121721;border:1px solid ${LINE};border-top:3px solid ${accent}"><div style="font-family:${DISPLAY};font-size:34px;line-height:38px;color:${total > 0 ? color : '#8d9bb1'}">${total}</div><div style="font-family:${TEXT};font-size:14px;line-height:20px;color:#c3cddb">${total === 1 ? one : label}</div></td>`;
}

function panel(section: DigestSection): string {
  const { label, color } = KINDS[section.kind];
  const border = (first: boolean) => (first ? '' : `border-top:1px solid ${LINE};`);
  const rows = section.items.map(
    ({ title, when }, index) =>
      `<tr><td style="padding:12px 8px 12px 16px;${border(index === 0)}font-family:${TEXT};font-size:16px;line-height:22px;font-weight:600;color:#f1f5f9;word-break:break-word">${escapeHtml(title)}</td><td align="right" valign="top" style="padding:12px 16px 12px 0;${border(index === 0)}font-family:${MONO};font-size:13px;line-height:22px;color:${color};white-space:nowrap">${when}</td></tr>`,
  );
  const rest = more(section).map(
    (text) =>
      `<tr><td colspan="2" style="padding:12px 16px;${border(false)}font-family:${TEXT};font-size:14px;line-height:20px;color:#a3b1c6">${text}</td></tr>`,
  );
  return `<tr><td style="padding:24px 0 8px"><img src="${mailImageUrl(section.kind)}" width="200" height="34" alt="${label}" style="display:block;border:0;font-family:${DISPLAY};font-size:22px;color:${color}"></td></tr><tr><td bgcolor="#121721" style="background:#121721;border:1px solid ${LINE};border-left:4px solid ${color}"><table ${TABLE} width="100%">${[...rows, ...rest].join('')}</table></td></tr>`;
}

export function digestEmail(
  person: { name: string; email: string },
  { subject, sections }: Digest,
  day: Day,
  appUrl: string,
): MailMessage {
  const greeting = `Olá, ${person.name}. Estes são os seus prazos.`;
  const date = longDay(day);
  const text = [
    date,
    greeting,
    ...sections.map((section) =>
      [
        `${KINDS[section.kind].label}:`,
        ...section.items.map(({ title, when }) =>
          section.kind === 'hoje' ? `- ${title}` : `- ${title} (${when})`,
        ),
        ...more(section),
      ].join('\n'),
    ),
    `Abrir o The Marques: ${appUrl}`,
    CLOSING,
  ].join('\n\n');
  const tiles = ORDER.map((kind) =>
    tile(kind, sections.find((section) => section.kind === kind)?.total ?? 0),
  ).join('<td width="8" style="font-size:0">&nbsp;</td>');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>Seu dia</title></head><body bgcolor="#04050a" style="margin:0;padding:0;background:#04050a">
<table ${TABLE} width="100%" bgcolor="#04050a" style="background:#04050a"><tr><td align="center" style="padding:16px 8px"><table ${TABLE} width="100%" style="max-width:600px">
<tr><td bgcolor="#0b0e14" align="center" style="background:#0b0e14"><img src="${mailImageUrl('topo')}" width="600" alt="The Marques: seu dia" style="display:block;width:100%;height:auto;border:0;font-family:${DISPLAY};font-size:30px;line-height:60px;color:#ffdf00"></td></tr>
<tr><td bgcolor="#0b0e14" style="background:#0b0e14;border-left:2px solid #b8892b;border-right:2px solid #b8892b;padding:8px 22px 4px"><table ${TABLE} width="100%">
<tr><td align="center" style="padding-bottom:20px"><div style="font-family:${MONO};font-size:14px;line-height:20px;color:#f5c518">${date}</div><div style="padding-top:8px;font-family:${TEXT};font-size:18px;line-height:26px;color:#f1f5f9">${escapeHtml(greeting)}</div></td></tr>
<tr><td><table ${TABLE} width="100%"><tr>${tiles}</tr></table></td></tr>${sections.map(panel).join('')}
<tr><td align="center" style="padding:28px 0 20px"><table ${TABLE}><tr><td bgcolor="#38bdf8" style="background:#38bdf8"><a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:14px 28px;font-family:${TEXT};font-size:16px;line-height:20px;font-weight:700;color:#04050a;text-decoration:none">Abrir o The Marques</a></td></tr></table></td></tr>
<tr><td align="center" style="padding:0 8px 8px;font-family:${TEXT};font-size:13px;line-height:20px;color:#8d9bb1">${CLOSING}</td></tr>
</table></td></tr>
<tr><td bgcolor="#0b0e14" style="background:#0b0e14;font-size:0"><img src="${mailImageUrl('pe')}" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>
</table></td></tr></table></body></html>`;
  const images = ['topo' as const, ...sections.map(({ kind }) => kind), 'pe' as const];
  return { to: person.email, subject, text, html, images };
}
