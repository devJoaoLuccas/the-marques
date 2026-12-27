import type { ReactNode } from 'react';
import { ModulePage } from '../modulos/module-page';
import { MODULES } from '../modulos/modules';

const module = MODULES.find(({ id }) => id === 'tarefas');

export function TasksModule({ title, children }: { title: string; children: ReactNode }) {
  if (!module) throw new Error('Falta o módulo de tarefas.');
  return (
    <ModulePage module={module} title={title}>
      {children}
    </ModulePage>
  );
}
