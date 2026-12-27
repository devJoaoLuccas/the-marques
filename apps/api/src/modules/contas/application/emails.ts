import type { MailMessage } from '../../../shared/mail/mailer.js';

interface Content {
  title: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  closing: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function compose(to: string, subject: string, content: Content): MailMessage {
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

/** O código vai depois do #, que o navegador não envia ao servidor nem a outros sites. */
const link = (appUrl: string, path: string, token: string) => `${appUrl}${path}#token=${token}`;

export const confirmationEmail = (appUrl: string, to: string, token: string) =>
  compose(to, 'Confirme seu e-mail', {
    title: 'Confirme seu e-mail',
    paragraphs: ['Falta um passo para usar o The Marques. O link vale por 24 horas.'],
    action: { label: 'Confirmar e-mail', url: link(appUrl, '/confirmar-email', token) },
    closing: 'Se você não criou esta conta, ignore este e-mail. Ela será apagada em 7 dias.',
  });

export const alreadyRegisteredEmail = (appUrl: string, to: string) =>
  compose(to, 'Você já tem uma conta', {
    title: 'Você já tem uma conta',
    paragraphs: [
      'Alguém tentou criar uma conta no The Marques com este e-mail, que já está cadastrado.',
      'Se foi você, é só entrar. Se esqueceu a senha, use "Esqueci a senha" na tela de entrada.',
    ],
    action: { label: 'Entrar', url: `${appUrl}/entrar` },
    closing: 'Se não foi você, nada mudou na sua conta.',
  });

export const passwordResetEmail = (appUrl: string, to: string, token: string) =>
  compose(to, 'Crie uma nova senha', {
    title: 'Crie uma nova senha',
    paragraphs: ['Recebemos um pedido para trocar a sua senha. O link vale por 1 hora.'],
    action: { label: 'Criar nova senha', url: link(appUrl, '/nova-senha', token) },
    closing: 'Se você não pediu a troca, ignore este e-mail. Sua senha continua a mesma.',
  });

export const passwordChangedEmail = (appUrl: string, to: string) =>
  compose(to, 'Sua senha foi trocada', {
    title: 'Sua senha foi trocada',
    paragraphs: ['A senha da sua conta foi trocada, e todos os aparelhos foram desconectados.'],
    action: { label: 'Entrar', url: `${appUrl}/entrar` },
    closing: 'Se não foi você, use "Esqueci a senha" agora para recuperar o acesso.',
  });
