import { faBell, faDownload, faPlus } from '@fortawesome/free-solid-svg-icons';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { dayText } from '../../shared/lib/dates';
import { useNow } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { LoadingList } from '../../shared/ui/loading';
import { EmptyState, LoadError, Panel, Screen } from '../../shared/ui/screen';
import { isInstalled } from '../ajustes/install';
import { pushState } from '../avisos/push';
import { useMe } from '../contas/session';
import { Avatar } from '../perfil/avatar';
import { doneText, isLate } from '../tarefas/plan';
import { useTaskActions } from '../tarefas/task-actions-context';
import { DayPeriodsList, TaskList } from '../tarefas/task-card';
import { useShown, useToday, type ShownTask } from '../tarefas/tasks';

export function TodayPage() {
  const me = useMe();
  return (
    <Screen title="Hoje" subtitle={dayText(useNow(), me.timezone)}>
      {me.modules.includes('tarefas') ? (
        <TasksToday />
      ) : (
        <>
          <DayBar text="Bom ter você aqui." />
          <PreparePanel />
        </>
      )}
    </Screen>
  );
}

function DayBar({ text }: { text: string }) {
  const me = useMe();
  return (
    <div className="daybar">
      <Avatar person={me} />
      <div>
        <p className="title-section">Olá, {me.name}</p>
        <p>{text}</p>
      </div>
      <svg className="wing" viewBox="0 0 150 116" preserveAspectRatio="none" aria-hidden="true">
        <path className="a" d="M30 0h14L14 58l30 58H30L0 58z" />
        <path className="b" d="M58 0h34L62 58l30 58H58L28 58z" />
        <path className="c" d="M100 0h16L86 58l30 58h-16L70 58z" />
        <path className="d" d="M124 0h26v116h-26L94 58z" />
      </svg>
      <img className="mark-r" alt="" src="/simbolos/r-512.png" />
    </div>
  );
}

const summary = (today: ShownTask[], late: number) => {
  const done = today.filter((task) => task.completedAt).length;
  const parts = [
    today.length > 0 && doneText(done, today.length),
    late > 0 && `${late} ${late === 1 ? 'atrasada' : 'atrasadas'}`,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(', ')}.` : 'Nada planejado para hoje.';
};

function TasksToday() {
  const { create } = useTaskActions();
  const now = useNow();
  const query = useToday();
  const date = query.data?.date ?? '';
  // Uma atrasada que acabou de ser concluída fica na lista até a tela atualizar.
  const late = useShown(query.data?.late ?? [], (task) => task.date !== null && task.date < date);
  const today = useShown(query.data?.tasks ?? [], (task) => task.date === date);
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando o seu dia" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const lateCount = [...late, ...today].filter((task) => isLate(task, now)).length;
  return (
    <>
      <DayBar text={summary(today, lateCount)} />
      <div className="columns">
        <div className="section">
          {late.length > 0 && (
            <section className="section">
              <h2 className="title-section">De dias anteriores</h2>
              <TaskList tasks={late} withDate />
            </section>
          )}
          {today.length > 0 ? (
            <>
              <h2 className="title-section">Seu dia</h2>
              <DayPeriodsList tasks={today} />
            </>
          ) : (
            <EmptyState title="Dia livre" text="As tarefas de hoje aparecem aqui, por período.">
              <Button icon={faPlus} kind="primary" onClick={() => create({ date })}>
                Planejar uma tarefa
              </Button>
            </EmptyState>
          )}
        </div>
        <PreparePanel />
      </div>
    </>
  );
}

function PreparePanel() {
  const { data: push } = useQuery({ queryKey: ['push-state'], queryFn: pushState, gcTime: 0 });
  const needsInstall = !isInstalled();
  const needsPush = push === 'off' || push === 'needs-install';
  if (!needsInstall && !needsPush) return null;
  return (
    <Panel title="Prepare o app">
      {needsInstall && (
        <Link className="button button-secondary" to="/ajustes">
          <Icon icon={faDownload} />
          Instalar neste aparelho
        </Link>
      )}
      {needsPush && (
        <Link className="button button-secondary" to="/ajustes">
          <Icon icon={faBell} />
          Ativar os avisos
        </Link>
      )}
    </Panel>
  );
}
