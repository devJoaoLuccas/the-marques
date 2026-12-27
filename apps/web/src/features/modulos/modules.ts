import {
  faBrain,
  faCalendarDays,
  faListCheck,
  faRepeat,
  faWallet,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import type { Schemas } from '@marques/api-client';

export type ModuleId = Schemas['Profile']['modules'][number];

export interface AppModule {
  id: ModuleId;
  path: string;
  title: string;
  icon: IconDefinition;
  /** O que o módulo faz, em poucas palavras. */
  about: string;
  soon: string;
}

export const MODULES: AppModule[] = [
  {
    id: 'tarefas',
    path: '/tarefas',
    title: 'Tarefas',
    about: 'Tarefas do dia, projetos e lembretes',
    icon: faListCheck,
    soon: 'É o próximo módulo: tarefas por período do dia, projetos e lembretes.',
  },
  {
    id: 'habitos',
    path: '/habitos',
    title: 'Hábitos',
    about: 'Hábitos do dia e a sua constância',
    icon: faRepeat,
    soon: 'Aqui você vai marcar os hábitos do dia e ver a sua constância.',
  },
  {
    id: 'financeiro',
    path: '/financeiro',
    title: 'Financeiro',
    about: 'Contas, cartões, orçamento e metas',
    icon: faWallet,
    soon: 'Aqui vão ficar contas, cartões, orçamento e metas.',
  },
  {
    id: 'agenda',
    path: '/agenda',
    title: 'Agenda',
    about: 'Compromissos e a Agenda Google',
    icon: faCalendarDays,
    soon: 'Aqui vão ficar os compromissos, junto com a Agenda Google.',
  },
  {
    id: 'segundo-cerebro',
    path: '/segundo-cerebro',
    title: 'Segundo Cérebro',
    about: 'Notas, links e ideias',
    icon: faBrain,
    soon: 'Aqui vão ficar notas, links e ideias, fáceis de encontrar depois.',
  },
];
