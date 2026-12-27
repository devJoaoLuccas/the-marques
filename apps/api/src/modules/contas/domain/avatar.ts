/** Ícones que a pessoa pode escolher. O imagem de cada um fica em `apps/web/public/avatares`. */
export const AVATARS = [
  'batman',
  'dick-grayson',
  'tim-drake',
  'jason-todd',
  'damian-wayne',
  'barbara-gordon',
  'cassandra-cain',
  'oraculo',
  'alfred',
  'azrael',
  'comissario-gordon',
  'coringa',
  'arlequina',
  'pinguim',
  'charada',
  'duas-caras',
  'mulher-gato',
  'hera-venenosa',
  'bane',
  'espantalho',
  'senhor-frio',
  'ras-al-ghul',
  'talia-al-ghul',
  'cara-de-barro',
] as const;

export type Avatar = (typeof AVATARS)[number];
