import type { Category } from './tasks';

export type CategoryIconId = NonNullable<Category['icon']>;

export const CATEGORY_ICONS: Record<CategoryIconId, string> = {
  casa: 'Casa',
  carro: 'Carro',
  pessoal: 'Pessoal',
  trabalho: 'Trabalho',
  financeiro: 'Financeiro',
  casal: 'Casal',
  saude: 'Saúde',
  estudos: 'Estudos',
  compras: 'Compras',
  lazer: 'Lazer',
  viagem: 'Viagem',
  alimentacao: 'Alimentação',
};
export const CATEGORY_ICON_IDS = Object.keys(CATEGORY_ICONS) as CategoryIconId[];

/** Têm também uma imagem da pessoa, em `public/categorias/fotos`. Ela não vai para o Git. */
export const WITH_PHOTO = new Set<CategoryIconId>([
  'casa',
  'carro',
  'pessoal',
  'trabalho',
  'casal',
  'viagem',
]);
