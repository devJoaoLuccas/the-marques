import { z } from 'zod';
import { APP_MODULES } from '../../domain/app-module.js';
import { AVATARS } from '../../domain/avatar.js';
import { dateTime } from '../../../../shared/http/schemas.js';

const isTimezone = (value: string) => {
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email('Digite um e-mail completo, como voce@exemplo.com.'));
const name = z.string().trim().min(1, 'Digite seu nome.').max(80, 'Use no máximo 80 caracteres.');
// O tamanho certo é regra de negócio. Aqui só se barra um texto grande demais para o cálculo.
const password = z.string().min(1, 'Digite sua senha.').max(1_000, 'Senha longa demais.');
const token = z.string().min(1).max(200);
const timezone = z
  .string()
  .max(64)
  .refine(isTimezone, 'Fuso horário desconhecido.')
  .meta({ example: 'America/Sao_Paulo' });

const avatar = z.enum(AVATARS, 'Escolha um dos ícones da lista.').nullable();
const modules = z
  .array(z.enum(APP_MODULES, 'Escolha módulos da lista.'))
  .min(1, 'Escolha pelo menos um módulo.')
  .max(APP_MODULES.length);

const hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use um horário como 12:00.');
const dayPeriods = z
  .object({ morningEnd: hour, afternoonEnd: hour })
  .refine(
    ({ morningEnd, afternoonEnd }) =>
      morningEnd > '00:00' && morningEnd < afternoonEnd && afternoonEnd < '23:59',
    { path: ['afternoonEnd'], error: 'A tarde precisa terminar depois da manhã.' },
  )
  .meta({ id: 'DayPeriods' });

export const signUpBody = z.object({ name, email, password, timezone }).meta({ id: 'SignUpBody' });
export const emailBody = z.object({ email }).meta({ id: 'EmailBody' });
export const signInBody = z.object({ email, password }).meta({ id: 'SignInBody' });
export const confirmEmailBody = z.object({ token }).meta({ id: 'ConfirmEmailBody' });
export const tokenPasswordBody = z.object({ token, password }).meta({ id: 'TokenPasswordBody' });
export const updateProfileBody = z
  .object({
    name: name.optional(),
    timezone: timezone.optional(),
    avatar: avatar.optional(),
    modules: modules.optional(),
    dayPeriods: dayPeriods.optional(),
    emailDigest: z.boolean().optional(),
  })
  .meta({ id: 'UpdateProfileBody' });

export const messageResponse = z.object({ message: z.string() }).meta({ id: 'MessageResponse' });
export const profileResponse = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    timezone: z.string(),
    avatar,
    askAvatar: z.boolean(),
    modules: z.array(z.enum(APP_MODULES)),
    askModules: z.boolean(),
    dayPeriods,
    emailDigest: z.boolean(),
    signInMethods: z.array(z.enum(['google', 'password'])),
  })
  .meta({ id: 'Profile' });
export const sessionsResponse = z
  .array(
    z
      .object({
        id: z.string(),
        device: z.string(),
        ip: z.string(),
        createdAt: dateTime,
        lastSeenAt: dateTime,
        current: z.boolean(),
      })
      .meta({ id: 'DeviceSession' }),
  )
  .meta({ id: 'DeviceSessions' });

export type SignUpBody = z.output<typeof signUpBody>;
export type EmailBody = z.output<typeof emailBody>;
export type SignInBody = z.output<typeof signInBody>;
export type ConfirmEmailBody = z.output<typeof confirmEmailBody>;
export type TokenPasswordBody = z.output<typeof tokenPasswordBody>;
export type UpdateProfileBody = z.output<typeof updateProfileBody>;
export type MessageResponse = z.output<typeof messageResponse>;
export type ProfileResponse = z.output<typeof profileResponse>;
export type SessionsResponse = z.output<typeof sessionsResponse>;
