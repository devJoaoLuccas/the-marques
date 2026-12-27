import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp, stubApi, type Replies } from '../../../test/render-app';
import { addDays, dayAndMonth, fullDay, longDay, todayIn, weekOf } from '../../shared/lib/day';
import { DayPeriodsPanel } from '../ajustes/day-periods-panel';
import { RequireSession } from '../contas/routes';
import { TodayPage } from '../hoje/today-page';
import type { Task } from './plan';
import { TaskActionsProvider } from './task-actions';
import { CategoriesPage, ProjectPage, ProjectsPage, TasksPage } from './pages';

const me = {
  id: '1',
  name: 'Ana',
  email: 'ana@x.com',
  timezone: 'UTC',
  avatar: null,
  askAvatar: false,
  modules: ['tarefas'],
  askModules: false,
  dayPeriods: { morningEnd: '12:00', afternoonEnd: '18:00' },
  emailDigest: true,
  signInMethods: [],
};
const today = todayIn('UTC');
const [monday = ''] = weekOf(today);
const task = (fields: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Pagar a luz',
  notes: '',
  items: [],
  projectId: null,
  categoryId: null,
  date: monday,
  period: 'morning',
  time: null,
  repeat: null,
  completedAt: null,
  dueDate: null,
  lateAt: null,
  version: 3,
  ...fields,
});
const failure = { status: 500, body: { code: 'internal_error', message: 'Falhou.' } };

const open = (path: string, replies: Replies = {}) => {
  const calls = stubApi({
    'GET /me': { body: me },
    'GET /tasks': { body: [] },
    'GET /tasks/without-date': { body: [] },
    'GET /tasks/trash': { body: [] },
    'GET /projects': { body: [] },
    'GET /task-categories': { body: [] },
    ...replies,
  });
  const app = renderApp(
    [
      {
        element: <RequireSession />,
        children: [
          { path: '/', element: <TodayPage /> },
          { path: '/tarefas', element: <TasksPage /> },
          { path: '/tarefas/projetos', element: <ProjectsPage /> },
          { path: '/tarefas/projetos/:id', element: <ProjectPage /> },
          { path: '/tarefas/categorias', element: <CategoriesPage /> },
          { path: '/ajustes', element: <DayPeriodsPanel /> },
        ].map((route) => ({
          ...route,
          element: <TaskActionsProvider>{route.element}</TaskActionsProvider>,
        })),
      },
    ],
    path,
  );
  const sent = (route: string) => calls.filter((call) => call.route === route).map((c) => c.body);
  return { ...app, calls, sent };
};
const slot = (day: string, name: string) =>
  screen.findByRole('group', { name: `${longDay(day)}, ${name}` });

/** Escolhe no calendário um dia do mês que está à vista. */
const pickDay = (day: string) =>
  // O jsdom não abre o popover: para ele, o calendário está escondido.
  within(screen.getByLabelText('Escolher: Dia')).getByRole('button', {
    name: new RegExp(`^${dayAndMonth(day)}(, hoje)?$`),
    hidden: true,
  });

beforeEach(() => {
  // Nem popover: sem o atributo, o menu fica visível.
  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      this.removeAttribute('popover');
    },
    hidePopover: () => undefined,
  });
  // O jsdom não tem janela modal.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close: () => undefined,
  });
});

describe('criar e editar (TAR-01)', () => {
  it('cria só com o título', async () => {
    const { user, sent } = open('/tarefas', { 'POST /tasks': { status: 201, body: task() } });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    await user.click(await screen.findByRole('button', { name: 'Criar tarefa' }));
    expect(screen.getByText('Digite o que precisa ser feito.')).toBeTruthy();
    await user.type(screen.getByLabelText('O que precisa ser feito'), ' Pagar a luz ');
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    expect(await screen.findByText('Tarefa criada.')).toBeTruthy();
    expect(sent('POST /tasks')).toEqual([
      {
        title: 'Pagar a luz',
        notes: '',
        items: [],
        projectId: null,
        categoryId: null,
        date: null,
        dueDate: null,
        period: null,
        time: null,
        repeat: null,
      },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pede o dia de quem tem horário, e o horário decide o período', async () => {
    const { user, sent } = open('/tarefas', { 'POST /tasks': { status: 201, body: task() } });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), 'Ligar');
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '15:00' } });
    expect(screen.getByLabelText<HTMLSelectElement>('Período').value).toBe('afternoon');
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    expect(screen.getByText('Escolha o dia.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^Dia Sem dia$/ }));
    await user.click(pickDay(monday));
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() =>
      expect(sent('POST /tasks')).toMatchObject([{ date: monday, period: null, time: '15:00' }]),
    );
  });

  it('o prazo começa igual ao dia e pode ser outro (TAR-07)', async () => {
    const { user, sent } = open(`/tarefas?ver=mes&dia=${monday}`, {
      'POST /tasks': { status: 201, body: task() },
    });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), 'Ligar');
    await user.click(screen.getByRole('button', { name: `Prazo ${fullDay(monday)}` }));
    const calendar = screen.getByLabelText('Escolher: Prazo');
    const next = addDays(monday, 1);
    await user.click(
      within(calendar).getByRole('button', {
        name: new RegExp(`^${dayAndMonth(next)}(, hoje)?$`),
        hidden: true,
      }),
    );
    expect(screen.getByRole('button', { name: `Prazo ${fullDay(next)}` })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() =>
      expect(sent('POST /tasks')).toMatchObject([{ date: monday, dueDate: next }]),
    );
  });

  it('repete nos dias escolhidos (TAR-08)', async () => {
    const { user, sent } = open(`/tarefas?ver=mes&dia=${monday}`, {
      'POST /tasks': { status: 201, body: task() },
    });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), 'Correr');
    await user.selectOptions(screen.getByLabelText('Repetir'), 'weekly');
    expect(screen.getByRole('button', { name: 'segunda' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'segunda' }));
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    expect(screen.getByText('Escolha pelo menos um dia da semana.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'sexta' }));
    await user.click(screen.getByRole('button', { name: 'terça' }));
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() =>
      expect(sent('POST /tasks')).toMatchObject([
        { date: monday, repeat: { frequency: 'weekly', weekdays: [2, 5] } },
      ]),
    );
  });

  it('pergunta até onde vai a mudança de uma tarefa que se repete', async () => {
    const repeating = task({ repeat: { frequency: 'daily', weekdays: [] } });
    const { user, sent } = open('/tarefas', {
      'GET /tasks': { body: [repeating] },
      'PUT /tasks/t1': { body: repeating },
    });
    await user.click(await screen.findByRole('button', { name: 'Pagar a luz' }));
    await user.click(screen.getByRole('menuitem', { name: 'Editar' }));
    await screen.findByRole('dialog', { name: 'Editar tarefa' });
    expect(screen.queryByLabelText('Repetir')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Nesta e nas próximas' }));
    await user.selectOptions(screen.getByLabelText('Repetir'), '');
    await user.click(screen.getByRole('button', { name: 'Salvar tarefa' }));
    await waitFor(() =>
      expect(sent('PUT /tasks/t1')).toMatchObject([
        { version: 3, scope: 'following', repeat: null },
      ]),
    );
  });

  it('mantém o que foi digitado quando outro aparelho mudou a tarefa', async () => {
    const { user } = open('/tarefas', {
      'GET /tasks': { body: [task()] },
      'PUT /tasks/t1': {
        status: 409,
        body: { code: 'stale_version', message: 'A tarefa mudou em outro aparelho.' },
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Pagar a luz' }));
    await user.click(screen.getByRole('menuitem', { name: 'Editar' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), ' hoje');
    await user.click(screen.getByRole('button', { name: 'Salvar tarefa' }));
    expect(await screen.findByText('A tarefa mudou em outro aparelho.')).toBeTruthy();
    expect(screen.getByDisplayValue('Pagar a luz hoje')).toBeTruthy();
  });

  it('exclui e desfaz', async () => {
    const { user, calls } = open('/tarefas', {
      'GET /tasks': { body: [task()] },
      'DELETE /tasks/t1': { status: 204 },
      'POST /tasks/t1/restore': { body: task() },
    });
    await user.click(await screen.findByRole('button', { name: 'Pagar a luz' }));
    await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    await user.click(await screen.findByRole('button', { name: 'Excluir tarefa' }));
    await user.click(await screen.findByRole('button', { name: 'Desfazer' }));
    await waitFor(() =>
      expect(calls.map(({ route }) => route)).toContain('POST /tasks/t1/restore'),
    );
  });
});

describe('semana (TAR-02, TAR-04 e TAR-05)', () => {
  it('põe cada tarefa no dia e no período dela', async () => {
    open('/tarefas', {
      'GET /tasks': {
        body: [
          task(),
          task({ id: 't2', title: 'Ler', date: addDays(monday, 6), period: 'evening' }),
          task({ id: 't3', title: 'Viajar', period: null }),
        ],
      },
      'GET /tasks/without-date': {
        body: [task({ id: 't4', title: 'Um dia', date: null, period: null })],
      },
    });
    expect(within(await slot(monday, 'manhã')).getByText('Pagar a luz')).toBeTruthy();
    expect(within(await slot(addDays(monday, 6), 'noite')).getByText('Ler')).toBeTruthy();
    expect(within(await slot(monday, 'dia todo')).getByText('Viajar')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Um dia' })).toBeTruthy();
  });

  it('abre as opções da tarefa e conclui pelos detalhes', async () => {
    const { user, calls } = open('/tarefas', {
      'GET /tasks': { body: [task({ dueDate: addDays(monday, 2), notes: 'No banco' })] },
      'POST /tasks/t1/complete': { body: task() },
    });
    await user.click(await screen.findByRole('button', { name: /^Pagar a luz/ }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Ver detalhes',
      'Editar',
      'Excluir',
    ]);
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement?.textContent).toBe('Excluir');
    await user.keyboard('{ArrowDown}{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Pagar a luz' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(within(dialog).getByText(fullDay(addDays(monday, 2)))).toBeTruthy();
    expect(within(dialog).getByText('No banco')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Concluir' }));
    await waitFor(() =>
      expect(calls.map(({ route }) => route)).toContain('POST /tasks/t1/complete'),
    );
  });

  it('muda de lugar com Shift e as setas, e o foco vai junto', async () => {
    let saved = task();
    const { user } = open('/tarefas', {
      'GET /tasks': () => ({ body: [saved] }),
      'PATCH /tasks/t1/plan': () => {
        saved = task({ date: addDays(monday, 1), version: 4 });
        return { body: saved };
      },
    });
    (await screen.findByRole('button', { name: 'Pagar a luz' })).focus();
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    const moved = await within(await slot(addDays(monday, 1), 'manhã')).findByRole('button');
    expect(document.activeElement).toBe(moved);
  });

  it('volta ao lugar e avisa quando não salva', async () => {
    const { user } = open('/tarefas', {
      'GET /tasks': { body: [task()] },
      'PATCH /tasks/t1/plan': failure,
    });
    (await screen.findByRole('button', { name: 'Pagar a luz' })).focus();
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(await screen.findByText(/A tarefa voltou ao lugar\./)).toBeTruthy();
    await waitFor(async () =>
      expect(within(await slot(monday, 'manhã')).getByText('Pagar a luz')).toBeTruthy(),
    );
  });

  it('troca de semana', async () => {
    const { user } = open(`/tarefas?dia=${monday}`);
    await user.click(await screen.findByRole('button', { name: 'Próxima semana' }));
    expect(await slot(addDays(monday, 7), 'manhã')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(await slot(monday, 'manhã')).toBeTruthy();
  });
});

describe('mês (TAR-03)', () => {
  it('conta as tarefas do dia e abre os três períodos', async () => {
    const { user } = open('/tarefas?ver=mes&dia=2026-12-10', {
      'GET /tasks': {
        body: ['a', 'b', 'c'].map((id) => task({ id, title: `Tarefa ${id}`, date: '2026-12-21' })),
      },
    });
    await user.click(await screen.findByRole('button', { name: /^21 de dezembro.*, 3 tarefas$/ }));
    expect(await screen.findByRole('heading', { name: longDay('2026-12-21') })).toBeTruthy();
    for (const name of ['Manhã', 'Tarde', 'Noite']) {
      expect(screen.getByRole('heading', { name })).toBeTruthy();
    }
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getByText('mais 1')).toBeTruthy();
  });

  it('anda pelos dias com as setas e pelos meses com Page Down', async () => {
    const { user } = open('/tarefas?ver=mes&dia=2026-12-31');
    (await screen.findByRole('button', { name: new RegExp(dayAndMonth('2026-12-31')) })).focus();
    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(document.activeElement?.textContent).toBe('24'));
    await user.keyboard('{PageDown}');
    expect(await screen.findByRole('heading', { name: 'Janeiro de 2027' })).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.textContent).toBe('24'));
  });
});

describe('prazos no calendário (TAR-07)', () => {
  const [, tuesday = '', , thursday = ''] = weekOf('2027-03-10');
  const late = (day: string) => `${addDays(day, 1)}T00:00:00.000Z`;
  const bill = task({ date: tuesday, dueDate: thursday, lateAt: late(thursday) });
  const tax = task({
    id: 't2',
    title: 'Imposto',
    date: null,
    period: null,
    dueDate: thursday,
    lateAt: late(thursday),
  });
  const replies = { 'GET /tasks': { body: [bill, tax] } };

  it('na semana, avisa no dia do prazo e abre os detalhes', async () => {
    const { user } = open(`/tarefas?dia=${tuesday}`, replies);
    const due = within(await screen.findByRole('group', { name: `${longDay(thursday)}, prazos` }));
    expect(due.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Prazo: Pagar a luz',
      'Prazo: Imposto',
    ]);
    const planned = within(await slot(tuesday, 'manhã'));
    expect(planned.getByRole('button').textContent).toBe('Pagar a luzPrazo 11/03');
    await user.click(due.getByRole('button', { name: /Imposto/ }));
    expect(await screen.findByRole('dialog', { name: 'Imposto' })).toBeTruthy();
  });

  it('no mês, conta os prazos do dia e lista o que vence nele', async () => {
    open(`/tarefas?ver=mes&dia=${thursday}`, replies);
    expect(await screen.findByRole('button', { name: '11 de março, 2 prazos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '9 de março, 1 tarefa' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Vence neste dia' })).toBeTruthy();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('não avisa do prazo igual ao dia nem da tarefa concluída', async () => {
    const same = task({ date: tuesday, dueDate: tuesday });
    const done = task({ ...bill, id: 't3', title: 'Feita', completedAt: late(tuesday) });
    open(`/tarefas?dia=${tuesday}`, { 'GET /tasks': { body: [same, done] } });
    expect(await screen.findByRole('button', { name: 'Pagar a luz' })).toBeTruthy();
    expect(screen.queryByText('Prazos')).toBeNull();
    expect(screen.queryByText(/^Prazo/)).toBeNull();
  });
});

describe('projetos e lixeira (TAR-06)', () => {
  it('mostra o andamento e cria um projeto', async () => {
    const { user, sent } = open('/tarefas/projetos', {
      'GET /projects': {
        body: [
          { id: 'p1', name: 'Casa', done: 1, total: 4, progress: 25 },
          { id: 'p2', name: 'Novo', done: 0, total: 0, progress: 0 },
        ],
      },
      'POST /projects': { status: 201, body: {} },
    });
    const bar = await screen.findByRole('progressbar', { name: 'Andamento de Casa' });
    expect(bar.getAttribute('aria-valuenow')).toBe('25');
    expect(screen.getByText(/sem tarefas ainda/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Novo projeto' }));
    await user.click(screen.getByRole('button', { name: 'Criar projeto' }));
    expect(screen.getByText('Digite o nome do projeto.')).toBeTruthy();
    await user.type(screen.getByLabelText('Nome do projeto'), 'Viagem');
    await user.click(screen.getByRole('button', { name: 'Criar projeto' }));
    await waitFor(() => expect(sent('POST /projects')).toEqual([{ name: 'Viagem' }]));
  });

  it('exclui o projeto e volta à lista', async () => {
    const { user, router } = open('/tarefas/projetos/p1', {
      'GET /projects/p1': {
        body: {
          id: 'p1',
          name: 'Casa',
          done: 0,
          total: 1,
          progress: 0,
          tasks: [task({ projectId: 'p1' })],
        },
      },
      'DELETE /projects/p1': { status: 204 },
    });
    expect(await screen.findByText('Pagar a luz')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Excluir projeto' }));
    const dialog = screen.getByRole('dialog', { name: 'Excluir projeto?' });
    await user.click(within(dialog).getByRole('button', { name: 'Excluir projeto' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/tarefas/projetos'));
  });

  it('explica quando o projeto não existe', async () => {
    open('/tarefas/projetos/p9');
    expect(await screen.findByText('Projeto não encontrado')).toBeTruthy();
  });

  it('restaura da lixeira', async () => {
    const { user, calls } = open('/tarefas?ver=lixeira', {
      'GET /tasks/trash': { body: [{ ...task(), deletedAt: '2026-12-20T10:00:00Z' }] },
      'POST /tasks/t1/restore': { body: task() },
    });
    await user.click(await screen.findByRole('button', { name: 'Restaurar Pagar a luz' }));
    expect(await screen.findByText('A tarefa voltou.')).toBeTruthy();
    expect(calls.map(({ route }) => route)).toContain('POST /tasks/t1/restore');
  });
});

describe('categorias', () => {
  const free = { icon: null, active: true, open: 0, done: 0, canDelete: true };
  const used = { icon: null, active: true, open: 1, done: 2, canDelete: false };
  const work = {
    ...free,
    id: 'c1',
    name: 'Trabalho',
    subcategories: [{ ...free, id: 'c2', name: 'Reuniões' }],
  };

  it('cria a tarefa em uma subcategoria e mostra o nome dela', async () => {
    const { user, sent } = open(`/tarefas?ver=mes&dia=${monday}`, {
      'GET /tasks': { body: [task({ categoryId: 'c2' })] },
      'GET /task-categories': { body: [work] },
      'POST /tasks': { status: 201, body: task() },
    });
    const card = await screen.findByText('Reuniões');
    expect(card.textContent).toBe('Categoria: Reuniões');
    await user.click(screen.getByRole('button', { name: 'Adicionar em Tarde' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), 'Alinhar');
    await user.selectOptions(screen.getByLabelText('Categoria'), 'Trabalho › Reuniões');
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() =>
      expect(sent('POST /tasks')).toMatchObject([
        { categoryId: 'c2', date: monday, period: 'afternoon' },
      ]),
    );
  });

  it('cria, muda o nome e exclui categorias e subcategorias', async () => {
    const { user, sent, calls } = open('/tarefas/categorias', {
      'GET /task-categories': { body: [work] },
      'POST /task-categories': { status: 201, body: {} },
      'PUT /task-categories/c1': { body: {} },
      'DELETE /task-categories/c2': { status: 204 },
    });
    await user.click(await screen.findByRole('button', { name: 'Nova categoria' }));
    await user.type(screen.getByLabelText('Nome da categoria'), 'Bem-estar');
    await user.click(screen.getByRole('button', { name: 'Saúde' }));
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Nova subcategoria em Trabalho' }));
    await user.click(screen.getByRole('button', { name: 'Criar subcategoria' }));
    expect(screen.getByText('Digite o nome da subcategoria.')).toBeTruthy();
    await user.type(screen.getByLabelText('Nome da subcategoria'), 'E-mails');
    await user.click(screen.getByRole('button', { name: 'Criar subcategoria' }));
    await waitFor(() =>
      expect(sent('POST /task-categories')).toEqual([
        { name: 'Bem-estar', parentId: null, icon: 'saude' },
        { name: 'E-mails', parentId: 'c1', icon: null },
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Trabalho' }));
    await user.click(screen.getByRole('menuitem', { name: 'Editar' }));
    await user.type(screen.getByLabelText('Nome da categoria'), ' novo');
    await user.click(screen.getByRole('button', { name: 'Salvar categoria' }));
    await waitFor(() =>
      expect(sent('PUT /task-categories/c1')).toEqual([{ name: 'Trabalho novo', icon: null }]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Reuniões' }));
    await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    await user.click(screen.getByRole('button', { name: 'Excluir subcategoria' }));
    expect(await screen.findByText('Subcategoria excluída.')).toBeTruthy();
    expect(calls.map(({ route }) => route)).toContain('DELETE /task-categories/c2');
  });

  it('com tarefas, só deixa inativar, e a inativa sai das escolhas', async () => {
    let active = true;
    const { user, calls } = open('/tarefas/categorias', {
      'GET /task-categories': () => ({
        body: [
          { ...work, ...used, active, subcategories: [{ ...work.subcategories[0], ...used }] },
        ],
      }),
      'POST /task-categories/c1/deactivate': () => {
        active = false;
        return { body: {} };
      },
      'POST /task-categories/c1/activate': () => {
        active = true;
        return { body: {} };
      },
    });
    const category = await screen.findByRole('button', { name: 'Trabalho' });
    await user.click(category);
    const refused = screen.getByRole('menuitem', { name: /^Excluir/ });
    expect(refused.textContent).toContain('só dá para inativar');
    await user.click(refused);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('menuitem', { name: 'Ver detalhes' }));
    expect(screen.getByRole('dialog', { name: 'Trabalho' }).textContent).toContain('concluídas2');
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    await user.click(category);
    await user.click(screen.getByRole('menuitem', { name: 'Inativar' }));
    await user.click(screen.getByRole('button', { name: 'Inativar' }));
    expect(await screen.findByText('Categoria inativada.')).toBeTruthy();
    // A subcategoria segue a categoria de cima.
    await user.click(await screen.findByRole('button', { name: /^Reuniões ?Inativa$/ }));
    expect(screen.queryByRole('menuitem', { name: /ativar$/ })).toBeNull();
    await user.keyboard('{Tab}');
    await user.click(screen.getByRole('button', { name: /^Trabalho ?Inativa$/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Reativar' }));
    await waitFor(() =>
      expect(calls.map(({ route }) => route)).toContain('POST /task-categories/c1/activate'),
    );
  });

  it('não oferece a categoria inativa, a não ser na tarefa que já é dela', async () => {
    const { user } = open('/tarefas', {
      'GET /tasks': { body: [task({ categoryId: 'c2' })] },
      'GET /task-categories': { body: [{ ...work, active: false }] },
    });
    const options = async () =>
      [...(await screen.findByLabelText<HTMLSelectElement>('Categoria')).options].map(
        ({ text }) => text,
      );
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    expect(await options()).toEqual(['Sem categoria']);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Pagar a luz' }));
    await user.click(screen.getByRole('menuitem', { name: 'Editar' }));
    expect(await options()).toEqual(['Sem categoria', 'Trabalho › Reuniões']);
  });
});

describe('Hoje (GER-02, TAR-07 e GER-07)', () => {
  const day = {
    date: today,
    pending: [
      task({
        id: 'l',
        title: 'Atrasada',
        date: addDays(today, -1),
        lateAt: '2020-01-01T12:00:00Z',
      }),
    ],
    upcoming: [],
    tasks: [
      task({ id: 'b', title: 'Depois', date: today, time: '11:00' }),
      task({ id: 'a', title: 'Antes', date: today, time: '09:00' }),
    ],
  };

  it('junta as atrasadas e o dia na ordem do horário', async () => {
    open('/', { 'GET /today': { body: day } });
    expect(await screen.findByText('0 de 2 feitas, 1 atrasada.')).toBeTruthy();
    expect(screen.getAllByRole('checkbox').map((box) => box.parentElement?.textContent)).toEqual([
      'Concluir Atrasada',
      'Concluir Antes',
      'Concluir Depois',
    ]);
  });

  it('mostra o que está perto de vencer, e concluir não o leva para as pendentes', async () => {
    const soon = (id: string, days: number) =>
      task({ id, title: `Prazo ${days}`, date: null, period: null, dueDate: addDays(today, days) });
    const { user } = open('/', {
      'GET /today': { body: { ...day, pending: [], upcoming: [soon('x', 1), soon('y', 3)] } },
      'POST /tasks/x/complete': () => new Promise(() => undefined),
    });
    expect(await screen.findByRole('heading', { name: 'A vencer' })).toBeTruthy();
    expect(screen.getByText('Vence amanhã')).toBeTruthy();
    expect(screen.getByText('Vence em 3 dias')).toBeTruthy();
    await user.click(screen.getByRole('checkbox', { name: 'Concluir Prazo 1' }));
    expect(screen.queryByRole('heading', { name: 'Pendentes' })).toBeNull();
  });

  it('desmarca e avisa quando a conclusão não salva', async () => {
    const { user } = open('/', {
      'GET /today': { body: day },
      'POST /tasks/a/complete': failure,
    });
    const box = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Concluir Antes' });
    await user.click(box);
    expect(await screen.findByText(/Nada mudou\./)).toBeTruthy();
    await waitFor(() => expect(box.checked).toBe(false));
  });

  it('sem internet, mostra os dados e não deixa mudar', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      open('/', { 'GET /today': { body: day } });
      const box = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Concluir Antes' });
      expect(box.disabled).toBe(true);
    } finally {
      online.mockRestore();
    }
  });
});

describe('períodos do dia', () => {
  it('recusa a tarde antes da manhã e salva o resto', async () => {
    const { user, sent } = open('/ajustes', { 'PATCH /me': { body: me } });
    const afternoon = await screen.findByLabelText('A tarde termina às');
    fireEvent.change(afternoon, { target: { value: '11:00' } });
    await user.click(screen.getByRole('button', { name: 'Salvar períodos' }));
    expect(screen.getByText('A tarde precisa terminar depois da manhã.')).toBeTruthy();
    fireEvent.change(afternoon, { target: { value: '19:00' } });
    await user.click(screen.getByRole('button', { name: 'Salvar períodos' }));
    expect(await screen.findByText('Períodos salvos.')).toBeTruthy();
    expect(sent('PATCH /me')).toEqual([
      { dayPeriods: { morningEnd: '12:00', afternoonEnd: '19:00' } },
    ]);
  });
});

describe('lista dentro da tarefa (TAR-11)', () => {
  const rice = { id: 'i1', text: 'Arroz', quantity: '5 kg', done: true };
  const eggs = { id: 'i2', text: 'Ovos', quantity: '', done: false };
  const shopping = task({
    id: 't1',
    title: 'Feira',
    date: null,
    period: null,
    items: [rice, eggs],
  });
  const openDetails = async (replies: Replies) => {
    const app = open('/tarefas', {
      'GET /tasks/without-date': { body: [shopping] },
      ...replies,
    });
    await app.user.click(await screen.findByRole('button', { name: 'Feira' }));
    await app.user.click(screen.getByRole('menuitem', { name: 'Ver detalhes' }));
    await screen.findByRole('dialog', { name: 'Feira' });
    return app;
  };

  it('cria a lista só com o teclado e ignora linhas vazias', async () => {
    const { user, sent } = open('/tarefas', { 'POST /tasks': { status: 201, body: shopping } });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), 'Feira');
    await user.click(screen.getByRole('button', { name: 'Criar lista' }));
    await user.type(screen.getByLabelText('Item 1'), 'Arroz{Tab}5 kg{Enter}Ovos{Enter}{Enter}');
    await user.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(screen.queryByRole('dialog', { name: 'Criar lista' })).toBeNull();
    expect(screen.getByText('2 itens: Arroz, Ovos')).toBeTruthy();
    expect(sent('POST /tasks')).toEqual([]);
    // Cancelar deixa a lista como estava.
    await user.click(screen.getByRole('button', { name: 'Editar lista' }));
    await user.click(screen.getByRole('button', { name: 'Remover Arroz' }));
    const list = within(screen.getByRole('dialog', { name: 'Editar lista' }));
    await user.click(list.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('2 itens: Arroz, Ovos')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() => expect(sent('POST /tasks')).toHaveLength(1));
    expect(sent('POST /tasks')[0]).toMatchObject({
      items: [
        { text: 'Arroz', quantity: '5 kg', done: false },
        { text: 'Ovos', quantity: '', done: false },
      ],
    });
  });

  it('ao marcar o último item, pergunta se a tarefa foi concluída', async () => {
    const { user, sent } = await openDetails({
      'PATCH /tasks/t1/items/i2': { body: shopping },
      'POST /tasks/t1/complete': { body: shopping },
    });
    await user.click(screen.getByRole('checkbox', { name: 'Ovos' }));
    expect(sent('PATCH /tasks/t1/items/i2')).toEqual([{ done: true }]);
    await user.click(screen.getByRole('button', { name: 'Ainda não' }));
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Ovos' }).checked).toBe(true);
    expect(sent('POST /tasks/t1/complete')).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Concluir' }));
    await waitFor(() => expect(sent('POST /tasks/t1/complete')).toHaveLength(1));
  });

  it('desfaz a marcação que não foi salva', async () => {
    const { user } = await openDetails({ 'PATCH /tasks/t1/items/i1': failure });
    await user.click(screen.getByRole('checkbox', { name: /Arroz/ }));
    expect(await screen.findByText(/O item não foi salvo/)).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /Arroz/ }).checked).toBe(true);
  });

  it('mostra 10 itens por página', async () => {
    const items = Array.from({ length: 12 }, (_, i) => ({
      id: `n${i}`,
      text: `Produto ${i + 1}`,
      quantity: '',
      done: false,
    }));
    const { user } = await openDetails({
      'GET /tasks/without-date': { body: [{ ...shopping, items }] },
    });
    expect(screen.getAllByRole('checkbox', { name: /Produto/ })).toHaveLength(10);
    expect(screen.getByText('0 de 12')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(screen.getByText('11 a 12 de 12')).toBeTruthy();
    expect(screen.getAllByRole('checkbox', { name: /Produto/ })).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(screen.getByRole('checkbox', { name: 'Produto 12' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(screen.getByRole('checkbox', { name: 'Produto 1' })).toBeTruthy();
  });

  it('ao passar de 10 itens na edição, segue para a página nova e volta quando ela esvazia', async () => {
    const { user, sent } = open('/tarefas', { 'POST /tasks': { status: 201, body: shopping } });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    await user.type(await screen.findByLabelText('O que precisa ser feito'), 'Feira');
    await user.click(screen.getByRole('button', { name: 'Criar lista' }));
    const names = Array.from({ length: 11 }, (_, i) => `p${i + 1}`);
    await user.type(screen.getByLabelText('Item 1'), names.join('{Enter}'));
    expect(screen.getByText('11 a 11 de 11')).toBeTruthy();
    expect(screen.queryByLabelText('Item 1')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Remover p11' }));
    expect(screen.getByLabelText<HTMLInputElement>('Item 10').value).toBe('p10');
    expect(screen.queryByRole('button', { name: 'Próxima página' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Pronto' }));
    await user.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() => expect(sent('POST /tasks')).toHaveLength(1));
    const [body] = sent('POST /tasks') as [{ items: { text: string }[] }];
    expect(body.items.map(({ text }) => text)).toEqual(names.slice(0, 10));
  });

  it('avisa quando o PDF não sai', async () => {
    const { user } = await openDetails({ 'GET /tasks/t1/checklist': failure });
    await user.click(screen.getByRole('button', { name: 'Exportar em PDF' }));
    expect(await screen.findByText(/O PDF não foi criado/)).toBeTruthy();
  });
});
