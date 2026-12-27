/** Ícones que a pessoa pode escolher. O desenho de cada um fica em `apps/web/public/avatares`. */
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
] as const;

export type Avatar = (typeof AVATARS)[number];
