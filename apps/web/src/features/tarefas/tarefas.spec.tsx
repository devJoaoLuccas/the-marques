import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp, stubApi, type Replies } from '../../../test/render-app';
import { addDays, dayAndMonth, longDay, todayIn, weekOf } from '../../shared/lib/day';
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
  signInMethods: [],
};
const today = todayIn('UTC');
const [monday = ''] = weekOf(today);
const task = (fields: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Pagar a luz',
  notes: '',
  projectId: null,
  categoryId: null,
  date: monday,
  period: 'morning',
  time: null,
  repeat: null,
  completedAt: null,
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
    'GET /task-categories/metrics': { body: { done: 0, late: 0, categories: [] } },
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
  screen.getByRole('button', {
    name: new RegExp(`^${dayAndMonth(day)}(, hoje)?$`),
    hidden: true,
  });

beforeEach(() => {
  Object.assign(HTMLElement.prototype, { hidePopover: () => undefined });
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
        projectId: null,
        categoryId: null,
        date: null,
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
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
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
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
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
    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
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

  it('muda de lugar pelo menu, antes mesmo de a API responder', async () => {
    let saved = task();
    const { user, sent } = open('/tarefas', {
      'GET /tasks': () => ({ body: [saved] }),
      'PATCH /tasks/t1/plan': () => {
        saved = task({ period: 'evening', version: 4 });
        return { body: saved };
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Pagar a luz' }));
    await user.click(await screen.findByRole('button', { name: 'Noite' }));
    expect(within(await slot(monday, 'noite')).getByText('Pagar a luz')).toBeTruthy();
    await waitFor(() =>
      expect(sent('PATCH /tasks/t1/plan')).toEqual([
        { date: monday, period: 'evening', time: null, version: 3 },
      ]),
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
  const work = {
    id: 'c1',
    name: 'Trabalho',
    subcategories: [{ id: 'c2', name: 'Reuniões' }],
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
    await user.type(screen.getByLabelText('Nome da categoria'), 'Saúde');
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Nova subcategoria em Trabalho' }));
    await user.click(screen.getByRole('button', { name: 'Criar subcategoria' }));
    expect(screen.getByText('Digite o nome da subcategoria.')).toBeTruthy();
    await user.type(screen.getByLabelText('Nome da subcategoria'), 'E-mails');
    await user.click(screen.getByRole('button', { name: 'Criar subcategoria' }));
    await waitFor(() =>
      expect(sent('POST /task-categories')).toEqual([
        { name: 'Saúde', parentId: null },
        { name: 'E-mails', parentId: 'c1' },
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Editar Trabalho' }));
    await user.type(screen.getByLabelText('Nome da categoria'), ' novo');
    await user.click(screen.getByRole('button', { name: 'Salvar categoria' }));
    await waitFor(() =>
      expect(sent('PUT /task-categories/c1')).toEqual([{ name: 'Trabalho novo' }]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Excluir Reuniões' }));
    await user.click(screen.getByRole('button', { name: 'Excluir subcategoria' }));
    expect(await screen.findByText('Subcategoria excluída.')).toBeTruthy();
    expect(calls.map(({ route }) => route)).toContain('DELETE /task-categories/c2');
  });

  it('mostra concluídas e atrasadas por categoria', async () => {
    const { user, router } = open('/tarefas/categorias', {
      'GET /task-categories/metrics': {
        body: {
          done: 4,
          late: 1,
          categories: [
            {
              id: 'c1',
              name: 'Trabalho',
              done: 3,
              late: 1,
              subcategories: [{ id: null, name: null, done: 3, late: 1 }],
            },
            { id: null, name: null, done: 1, late: 0, subcategories: [] },
          ],
        },
      },
    });
    expect(await screen.findAllByText('75%')).toHaveLength(2);
    expect(screen.getByText('Sem categoria')).toBeTruthy();
    expect(screen.getByText('Sem subcategoria')).toBeTruthy();
    expect(screen.getAllByText('1 atrasada')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Ano' }));
    expect(router.state.location.search).toBe('?periodo=ano');
    expect(screen.getByRole('heading', { name: today.slice(0, 4) })).toBeTruthy();
  });
});

describe('Hoje (GER-02, TAR-07 e GER-07)', () => {
  const day = {
    date: today,
    late: [
      task({
        id: 'l',
        title: 'Atrasada',
        date: addDays(today, -1),
        lateAt: '2020-01-01T12:00:00Z',
      }),
    ],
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
