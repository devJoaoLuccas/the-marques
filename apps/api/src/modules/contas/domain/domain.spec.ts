import { describe, expect, it } from 'vitest';
import { normalizeEmail } from './email.js';
import { decideGoogleSignIn, googleOwnsEmail, type GoogleProfile } from './google-sign-in.js';
import { normalizePassword, passwordProblem } from './password-policy.js';

describe('senha', () => {
  it.each([
    ['14 caracteres', 'a'.repeat(14), false],
    ['15 caracteres', 'a'.repeat(15), true],
    ['frase com espaços e acentos', 'café com pão às 7', true],
    ['128 caracteres', 'a'.repeat(128), true],
    ['129 caracteres', 'a'.repeat(129), false],
  ])('%s', (_, password, accepted) => {
    expect(passwordProblem(password) === undefined).toBe(accepted);
  });

  it('conta um emoji como um caractere', () => {
    expect(passwordProblem('🦇'.repeat(14))).toBeDefined();
    expect(passwordProblem('🦇'.repeat(15))).toBeUndefined();
  });

  it('gera os mesmos bytes para o mesmo acento digitado de outro jeito', () => {
    expect(normalizePassword('cafe\u0301')).toBe(normalizePassword('caf\u00e9'));
  });
});

it('normaliza o e-mail', () => {
  expect(normalizeEmail('  Ana@Exemplo.COM ')).toBe('ana@exemplo.com');
});

describe('regras de entrar com Google', () => {
  const gmail: GoogleProfile = { sub: '1', email: 'ana@gmail.com', emailVerified: true };
  const workspace = { ...gmail, email: 'ana@empresa.com', hostedDomain: 'empresa.com' };
  const other = { ...gmail, email: 'ana@outro.com' };
  const account = { confirmed: true, hasPassword: true, hasGoogle: false };
  const pending = { ...account, confirmed: false, hasPassword: false };

  it.each([
    ['Gmail', gmail, true],
    ['Workspace', workspace, true],
    ['outro provedor', other, false],
    ['Gmail não verificado', { ...gmail, emailVerified: false }, false],
    ['domínio parecido com Gmail', { ...gmail, email: 'ana@naogmail.com' }, false],
  ])('sabe se o Google responde pelo e-mail: %s', (_, profile, owns) => {
    expect(googleOwnsEmail(profile)).toBe(owns);
  });

  it.each([
    ['Gmail sem conta', gmail, null, 'create-confirmed'],
    ['Workspace sem conta', workspace, null, 'create-confirmed'],
    ['outro provedor sem conta', other, null, 'confirm-by-email'],
    ['Gmail com cadastro pendente', gmail, pending, 'take-over-unconfirmed'],
    ['outro provedor com cadastro pendente', other, pending, 'confirm-by-email'],
    ['Gmail com conta de senha', gmail, account, 'link-and-sign-in'],
    ['outro provedor com conta de senha', other, account, 'ask-password'],
    ['conta que já tem outro Google', gmail, { ...account, hasGoogle: true }, 'reject'],
    ['e-mail não verificado', { ...gmail, emailVerified: false }, null, 'reject'],
  ] as const)('%s', (_, profile, existing, decision) => {
    expect(decideGoogleSignIn(profile, existing)).toBe(decision);
  });
});
