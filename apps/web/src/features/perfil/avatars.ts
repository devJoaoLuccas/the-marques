import type { Profile } from '../contas/session';

export type AvatarId = NonNullable<Profile['avatar']>;

interface AvatarInfo {
  name: string;
  detail?: string;
  group: 'Batfamília' | 'Vilões';
}

/** O nome de cada ícone e, quando ajuda, quem a pessoa é sob a máscara. */
export const AVATARS: Record<AvatarId, AvatarInfo> = {
  batman: { name: 'Batman', group: 'Batfamília' },
  'dick-grayson': { name: 'Dick Grayson', detail: 'Robin', group: 'Batfamília' },
  'tim-drake': { name: 'Tim Drake', detail: 'Robin', group: 'Batfamília' },
  'jason-todd': { name: 'Jason Todd', detail: 'Red Hood', group: 'Batfamília' },
  'damian-wayne': { name: 'Damian Wayne', detail: 'Robin', group: 'Batfamília' },
  'barbara-gordon': { name: 'Barbara Gordon', detail: 'Batgirl', group: 'Batfamília' },
  'cassandra-cain': { name: 'Cassandra Cain', detail: 'Batgirl', group: 'Batfamília' },
  oraculo: { name: 'Oráculo', group: 'Batfamília' },
  alfred: { name: 'Alfred', group: 'Batfamília' },
  azrael: { name: 'Azrael', group: 'Batfamília' },
  'comissario-gordon': { name: 'Comissário Gordon', group: 'Batfamília' },
  coringa: { name: 'Coringa', group: 'Vilões' },
  arlequina: { name: 'Arlequina', group: 'Vilões' },
  pinguim: { name: 'Pinguim', group: 'Vilões' },
  charada: { name: 'Charada', group: 'Vilões' },
  'duas-caras': { name: 'Duas-Caras', group: 'Vilões' },
  'mulher-gato': { name: 'Mulher-Gato', group: 'Vilões' },
  'hera-venenosa': { name: 'Hera Venenosa', group: 'Vilões' },
  bane: { name: 'Bane', group: 'Vilões' },
  espantalho: { name: 'Espantalho', group: 'Vilões' },
  'senhor-frio': { name: 'Senhor Frio', group: 'Vilões' },
  'ras-al-ghul': { name: "Ra's al Ghul", group: 'Vilões' },
  'talia-al-ghul': { name: 'Talia al Ghul', group: 'Vilões' },
  'cara-de-barro': { name: 'Cara de Barro', group: 'Vilões' },
};

export const AVATAR_IDS = Object.keys(AVATARS) as AvatarId[];
