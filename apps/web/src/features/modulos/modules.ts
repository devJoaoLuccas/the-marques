import {
  faBrain,
  faCalendarDays,
  faListCheck,
  faRepeat,
  faWallet,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';

export interface AppModule {
  path: string;
  title: string;
  icon: IconDefinition;
  soon: string;
}

export const MODULES: AppModule[] = [
  {
    path: '/tarefas',
    title: 'Tarefas',
    icon: faListCheck,
    soon: 'É o próximo módulo: tarefas por período do dia, projetos e lembretes.',
  },
  {
    path: '/habitos',
    title: 'Hábitos',
    icon: faRepeat,
    soon: 'Aqui você vai marcar os hábitos do dia e ver a sua constância.',
  },
  {
    path: '/financeiro',
    title: 'Financeiro',
    icon: faWallet,
    soon: 'Aqui vão ficar contas, cartões, orçamento e metas.',
  },
  {
    path: '/agenda',
    title: 'Agenda',
    icon: faCalendarDays,
    soon: 'Aqui vão ficar os compromissos, junto com a Agenda Google.',
  },
  {
    path: '/segundo-cerebro',
    title: 'Segundo Cérebro',
    icon: faBrain,
    soon: 'Aqui vão ficar notas, links e ideias, fáceis de encontrar depois.',
  },
];
