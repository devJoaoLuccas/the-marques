import { dayText } from '../../shared/lib/dates';
import { useNow } from '../../shared/lib/hooks';
import { LoadingList } from '../../shared/ui/loading';
import { LoadError, Screen } from '../../shared/ui/screen';
import { useMe } from '../contas/session';
import { Avatar } from '../perfil/avatar';
import { doneText, isLate, type Task } from '../tarefas/plan';
import { DayPeriodsList, TaskList } from '../tarefas/task-card';
import { useShown, useToday, type ShownTask } from '../tarefas/tasks';

export function TodayPage() {
  const me = useMe();
  return (
    <Screen title="Hoje" subtitle={dayText(useNow(), me.timezone)}>
      {me.modules.includes('tarefas') ? <TasksToday /> : <DayBar text="Bom ter você aqui." />}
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
  const now = useNow();
  const query = useToday();
  const date = query.data?.date ?? '';
  // Uma tarefa que acabou de ser concluída fica na lista dela até a tela atualizar.
  const stays = (list: Task[]) => (task: Task) =>
    task.date !== date && list.some(({ id }) => id === task.id);
  const { pending: late = [], upcoming: soon = [] } = query.data ?? {};
  const pending = useShown(late, stays(late));
  const upcoming = useShown(soon, stays(soon));
  const today = useShown(query.data?.tasks ?? [], (task) => task.date === date);
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando o seu dia" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const lateCount = [...pending, ...today].filter((task) => isLate(task, now)).length;
  return (
    <>
      <DayBar text={summary(today, lateCount)} />
      {pending.length > 0 && (
        <section className="section">
          <h2 className="title-section">Pendentes</h2>
          <TaskList tasks={pending} withDate />
        </section>
      )}
      {upcoming.length > 0 && (
        <section className="section">
          <h2 className="title-section">A vencer</h2>
          <TaskList tasks={upcoming} withDate dueFrom={date} />
        </section>
      )}
      <section className="section">
        <h2 className="title-section">Seu dia</h2>
        <DayPeriodsList date={date} tasks={today} />
      </section>
    </>
  );
}
