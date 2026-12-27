import type { Profile } from '../contas/session';

export type AvatarId = NonNullable<Profile['avatar']>;

/** O nome de cada ícone e, quando ajuda, quem a pessoa é sob a máscara. */
export const AVATARS: Record<AvatarId, { name: string; detail?: string }> = {
  batman: { name: 'Batman' },
  'dick-grayson': { name: 'Dick Grayson', detail: 'Robin' },
  'tim-drake': { name: 'Tim Drake', detail: 'Robin' },
  'jason-todd': { name: 'Jason Todd', detail: 'Red Hood' },
  'damian-wayne': { name: 'Damian Wayne', detail: 'Robin' },
  'barbara-gordon': { name: 'Barbara Gordon', detail: 'Batgirl' },
  'cassandra-cain': { name: 'Cassandra Cain', detail: 'Batgirl' },
  oraculo: { name: 'Oráculo' },
  alfred: { name: 'Alfred' },
  azrael: { name: 'Azrael' },
  'comissario-gordon': { name: 'Comissário Gordon' },
};

export const AVATAR_IDS = Object.keys(AVATARS) as AvatarId[];
