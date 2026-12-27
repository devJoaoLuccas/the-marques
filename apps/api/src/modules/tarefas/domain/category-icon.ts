/** Ícones que uma categoria pode ter. O desenho de cada um fica em `apps/web/public/categorias`. */
export const CATEGORY_ICONS = [
  'casa',
  'carro',
  'pessoal',
  'trabalho',
  'financeiro',
  'casal',
  'saude',
  'estudos',
  'compras',
  'lazer',
  'viagem',
  'alimentacao',
] as const;

export type CategoryIcon = (typeof CATEGORY_ICONS)[number];
