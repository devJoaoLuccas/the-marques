/** Módulos do app, na ordem do menu. O nome e o ícone de cada um ficam no site. */
export const APP_MODULES = [
  'tarefas',
  'habitos',
  'financeiro',
  'agenda',
  'segundo-cerebro',
] as const;

export type AppModule = (typeof APP_MODULES)[number];
