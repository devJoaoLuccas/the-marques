import { compose } from '../../../shared/mail/compose.js';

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
