import { createHash, randomBytes } from 'node:crypto';

/** 256 bits de sorteio: impossível de adivinhar, então um hash simples basta no banco. */
export const newSecretToken = () => randomBytes(32).toString('base64url');

export const hashToken = (token: string) => createHash('sha256').update(token).digest('base64url');
