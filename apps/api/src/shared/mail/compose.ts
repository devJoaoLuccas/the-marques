import type { MailMessage } from './mailer.js';

interface Content {
  title: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  closing: string;
}

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** O texto e o HTML de um e-mail do app, com o mesmo conteúdo. */
export function compose(to: string, subject: string, content: Content): MailMessage {
  const { title, paragraphs, action, closing } = content;
  const text = [
    ...paragraphs,
    ...(action ? [`${action.label}: ${action.url}`] : []),
    closing,
    'The Marques',
  ].join('\n\n');
  const paragraph = (value: string, color = '#334155') =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${color}">${escapeHtml(value)}</p>`;
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#0369a1;color:#ffffff;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a></p>`
    : '';
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#f1f5f9;font-family:system-ui,-apple-system,'Segoe UI',sans-serif"><div style="max-width:480px;margin:0 auto;padding:24px;border-radius:10px;background:#ffffff"><h1 style="margin:0 0 16px;font-size:22px;line-height:30px;color:#0f172a">${escapeHtml(title)}</h1>${paragraphs.map((p) => paragraph(p)).join('')}${button}${paragraph(closing, '#596880')}</div></body></html>`;
  return { to, subject, text, html };
}
