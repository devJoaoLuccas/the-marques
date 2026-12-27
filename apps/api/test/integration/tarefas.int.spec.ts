import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, weekdayOf } from '../../src/modules/tarefas/domain/day.js';
import { DAY, HOUR } from '../../src/shared/clock.js';
import { TestApp, type Browser } from '../support/test-app.js';

let app: TestApp;
beforeAll(async () => {
  app = await TestApp.start();
});
afterAll(() => app.stop());

const DAILY = { frequency: 'daily', weekdays: [] };

const today = async (browser: Browser): Promise<string> => (await browser.get('/today')).body.date;
const create = async (browser: Browser, task: object) =>
  (await browser.post('/tasks', { title: 'Tarefa', ...task }).expect(201)).body;
const list = async (browser: Browser, from: string, to = from) =>
  (await browser.get(`/tasks?from=${from}&to=${to}`).expect(200)).body;
const titles = (tasks: { title: string }[]) => tasks.map(({ title }) => title);
const datesOf = (tasks: { date: string }[]) => tasks.map(({ date }) => date);
const lateNotices = async (browser: Browser) =>
  (await browser.get('/notices').expect(200)).body.items as { title: string; body: string }[];

/** Leva o relógio até um instante. */
const goTo = (instant: string, extra = 1_000) =>
  app.clock.advance(new Date(instant).getTime() - app.clock.now().getTime() + extra);

describe('tarefas (TAR-01)', () => {
  it('pede só o título', async () => {
    const ana = await app.person();
    const task = await create(ana, { title: '  Comprar pão ' });
    expect(task).toMatchObject({
      title: 'Comprar pão',
      notes: '',
      date: null,
      period: null,
      time: null,
      projectId: null,
      categoryId: null,
      repeat: null,
      completedAt: null,
      lateAt: null,
      version: 1,
    });
    expect(titles((await ana.get('/tasks/without-date')).body)).toEqual(['Comprar pão']);
    const empty = await ana.post('/tasks', { title: '  ' }).expect(400);
    expect(empty.body.fields[0].field).toBe('title');
  });

  it('não aceita período ou horário sem dia, nem valores fora do formato', async () => {
    const ana = await app.person();
    for (const wrong of [
      { period: 'morning' },
      { time: '10:00' },
      { date: '2026-02-30' },
      { date: '2026-12-27', time: '24:00' },
      { date: '2026-12-27', period: 'night' },
    ]) {
      await ana.post('/tasks', { title: 'X', ...wrong }).expect(400);
    }
  });

  it('edita todos os campos', async () => {
    const ana = await app.person();
    const { id: projectId } = (await ana.post('/projects', { name: 'Site' })).body;
    const task = await create(ana, {});
    const date = await today(ana);
    const change = { title: 'Nova', notes: 'Detalhe', projectId, date, time: '15:00' };
    const edited = (await ana.put(`/tasks/${task.id}`, { ...change, version: 1 }).expect(200)).body;
    expect(edited).toMatchObject({ ...change, period: 'afternoon', version: 2 });
    expect(await list(ana, date)).toEqual([edited]);
  });

  it('avisa quando a tarefa mudou em outro aparelho, e não perde a mudança', async () => {
    const ana = await app.person();
    const task = await create(ana, {});
    await ana.put(`/tasks/${task.id}`, { title: 'Do celular', version: 1 }).expect(200);
    const stale = await ana.put(`/tasks/${task.id}`, { title: 'Do PC', version: 1 }).expect(409);
    expect(stale.body.code).toBe('stale_version');
    expect(titles((await ana.get('/tasks/without-date')).body)).toEqual(['Do celular']);
  });

  it('conclui e reabre, e repetir o pedido não muda nada', async () => {
    const ana = await app.person();
    const { id } = await create(ana, {});
    const done = (await ana.post(`/tasks/${id}/complete`).expect(200)).body;
    expect(done.completedAt).not.toBeNull();
    expect((await ana.post(`/tasks/${id}/complete`).expect(200)).body).toEqual(done);
    expect((await ana.post(`/tasks/${id}/reopen`).expect(200)).body.completedAt).toBeNull();
  });

  it('guarda a excluída por 30 dias na lixeira, de onde ela pode voltar', async () => {
    const other = await TestApp.start();
    try {
      const ana = await other.person();
      const task = await create(ana, {});
      await ana.delete(`/tasks/${task.id}`).expect(204);
      await ana.delete(`/tasks/${task.id}`).expect(404);
      await ana.post(`/tasks/${task.id}/complete`).expect(404);
      expect((await ana.get('/tasks/without-date')).body).toEqual([]);
      expect((await ana.get('/tasks/trash')).body[0].id).toBe(task.id);

      await ana.post(`/tasks/${task.id}/restore`).expect(200);
      expect((await ana.get('/tasks/without-date')).body).toHaveLength(1);

      await ana.delete(`/tasks/${task.id}`).expect(204);
      const inTrash = () => other.sql('SELECT id FROM task');
      other.clock.advance(29 * DAY);
      await other.runner.cleanup();
      expect(await inTrash()).toHaveLength(1);
      other.clock.advance(2 * DAY);
      await other.runner.cleanup();
      expect(await inTrash()).toHaveLength(0);
    } finally {
      await other.stop();
    }
  });
});

describe('semana e mês (TAR-02 e TAR-03)', () => {
  it('traz só os dias pedidos, com o período de cada tarefa, na ordem do horário', async () => {
    const ana = await app.person();
    await create(ana, { title: 'Depois', date: '2027-03-04', period: 'morning' });
    await create(ana, { title: 'Às 9', date: '2027-03-04', time: '09:00' });
    await create(ana, { title: 'Às 8', date: '2027-03-04', time: '08:00' });
    await create(ana, { title: 'Fora', date: '2027-03-08' });
    const week = await list(ana, '2027-03-01', '2027-03-07');
    expect(titles(week)).toEqual(['Às 8', 'Às 9', 'Depois']);
    expect(new Set(week.map((task: { period: string }) => task.period))).toEqual(
      new Set(['morning']),
    );
  });

  it('limita o tamanho do período pedido', async () => {
    const ana = await app.person();
    await ana.get('/tasks?from=2027-01-01&to=2027-03-03').expect(200);
    await ana.get('/tasks?from=2027-01-01&to=2027-03-04').expect(400);
    await ana.get('/tasks?from=2027-01-02&to=2027-01-01').expect(400);
    await ana.get('/tasks').expect(400);
  });
});

describe('replanejar (TAR-04 e TAR-05)', () => {
  it('muda dia, período e horário, e recusa uma versão antiga', async () => {
    const ana = await app.person();
    const task = await create(ana, { date: '2027-03-01', time: '09:00' });
    const plan = { date: '2027-03-02', period: 'evening', time: null };
    const moved = await ana.patch(`/tasks/${task.id}/plan`, { ...plan, version: 1 }).expect(200);
    expect(moved.body).toMatchObject({ ...plan, version: 2 });
    await ana.patch(`/tasks/${task.id}/plan`, { ...plan, version: 1 }).expect(409);
    expect(await list(ana, '2027-03-01')).toEqual([]);
  });
});

describe('projetos (TAR-06)', () => {
  it('mostra 0% sem tarefas e depois concluídas ÷ total', async () => {
    const ana = await app.person();
    const { body: project } = await ana.post('/projects', { name: 'Site' }).expect(201);
    expect(project).toMatchObject({ name: 'Site', done: 0, total: 0, progress: 0 });
    const task = await create(ana, { projectId: project.id });
    for (const title of ['B', 'C']) await create(ana, { title, projectId: project.id });
    const trashed = await create(ana, { projectId: project.id });
    await ana.delete(`/tasks/${trashed.id}`);
    await ana.post(`/tasks/${task.id}/complete`);
    const [listed] = (await ana.get('/projects').expect(200)).body;
    expect(listed).toMatchObject({ done: 1, total: 3, progress: 33 });
    expect((await ana.get(`/projects/${project.id}`).expect(200)).body.tasks).toHaveLength(3);
  });

  it('não conta as próximas vezes de uma tarefa que se repete', async () => {
    const ana = await app.person();
    const { id: projectId } = (await ana.post('/projects', { name: 'Casa' })).body;
    await create(ana, { projectId, date: await today(ana), repeat: DAILY });
    expect((await ana.get('/projects')).body[0].total).toBe(1);
  });

  it('muda o nome, e excluir o projeto mantém as tarefas', async () => {
    const ana = await app.person();
    const { id } = (await ana.post('/projects', { name: 'Sit' })).body;
    await ana.put(`/projects/${id}`, { name: 'Site' }).expect(200);
    await create(ana, { projectId: id });
    await create(ana, { projectId: id, date: await today(ana), repeat: DAILY });
    await ana.delete(`/projects/${id}`).expect(204);
    expect((await ana.get('/projects')).body).toEqual([]);
    expect((await ana.get('/tasks/without-date')).body[0].projectId).toBeNull();
  });

  it('o próprio banco impede apontar para o projeto de outra conta', async () => {
    const [ana, bia] = [await app.person(), await app.person()];
    const { id } = (await ana.post('/projects', { name: 'Da Ana' })).body;
    const task = await create(bia, {});
    await expect(
      app.sql('UPDATE task SET project_id = $1 WHERE id = $2', [id, task.id]),
    ).rejects.toThrow(/foreign key/);
  });
});

describe('categorias', () => {
  const add = async (browser: Browser, name: string, parentId?: string) =>
    (await browser.post('/task-categories', { name, parentId }).expect(201)).body.id as string;
  const complete = (browser: Browser, id: string) =>
    browser.post(`/tasks/${id}/complete`).expect(200);
  const metrics = async (browser: Browser, from: string, to = from) =>
    (await browser.get(`/task-categories/metrics?from=${from}&to=${to}`).expect(200)).body;

  it('tem um nível de subcategorias, em ordem alfabética', async () => {
    const ana = await app.person();
    const work = await add(ana, ' Trabalho ');
    const home = await add(ana, 'Casa');
    const meetings = await add(ana, 'Reuniões', work);
    const emails = await add(ana, 'E-mails', work);
    await ana.put(`/task-categories/${home}`, { name: 'Lar' }).expect(200);
    expect((await ana.get('/task-categories')).body).toEqual([
      { id: home, name: 'Lar', subcategories: [] },
      {
        id: work,
        name: 'Trabalho',
        subcategories: [
          { id: emails, name: 'E-mails' },
          { id: meetings, name: 'Reuniões' },
        ],
      },
    ]);
    await ana.post('/task-categories', { name: ' ' }).expect(400);
    const deep = await ana.post('/task-categories', { name: 'X', parentId: meetings }).expect(422);
    expect(deep.body.fields[0].field).toBe('parentId');
  });

  it('acompanha a tarefa e todas as vezes de uma repetição', async () => {
    const ana = await app.person();
    const date = await today(ana);
    const categoryId = await add(ana, 'Saúde');
    await create(ana, { date, repeat: DAILY, categoryId });
    app.clock.advance(3 * DAY);
    await app.work();
    const all = await list(ana, date, addDays(date, 61));
    expect(all.length).toBeGreaterThan(60);
    expect(all.every((task: { categoryId: string }) => task.categoryId === categoryId)).toBe(true);
  });

  it('excluir a subcategoria leva as tarefas para a categoria, e excluir a categoria as solta', async () => {
    const ana = await app.person();
    const work = await add(ana, 'Trabalho');
    const meetings = await add(ana, 'Reuniões', work);
    const emails = await add(ana, 'E-mails', work);
    const date = await today(ana);
    await create(ana, { date, categoryId: meetings });
    await create(ana, { date, categoryId: emails, repeat: DAILY });
    const categoriesOf = async () =>
      (await list(ana, date)).map((task: { categoryId: string | null }) => task.categoryId);
    await ana.delete(`/task-categories/${meetings}`).expect(204);
    expect((await categoriesOf()).sort()).toEqual([work, emails].sort());
    await ana.delete(`/task-categories/${work}`).expect(204);
    expect(await categoriesOf()).toEqual([null, null]);
    expect((await ana.get('/task-categories')).body).toEqual([]);
  });

  it('conta concluídas e atrasadas por categoria, no período e no fuso da pessoa', async () => {
    const ana = await app.person();
    const work = await add(ana, 'Trabalho');
    const meetings = await add(ana, 'Reuniões', work);
    const date = await today(ana);
    for (const categoryId of [work, meetings, meetings, null]) {
      await complete(ana, (await create(ana, { categoryId })).id);
    }
    const trashed = await create(ana, { categoryId: work });
    await complete(ana, trashed.id);
    await ana.delete(`/tasks/${trashed.id}`).expect(204);
    await create(ana, { date: addDays(date, -1), categoryId: work });
    // Ainda não venceu.
    await create(ana, { date: addDays(date, 1), categoryId: work });
    expect(await metrics(ana, addDays(date, -1), addDays(date, 1))).toEqual({
      done: 4,
      late: 1,
      categories: [
        {
          id: work,
          name: 'Trabalho',
          done: 3,
          late: 1,
          subcategories: [
            { id: meetings, name: 'Reuniões', done: 2, late: 0 },
            { id: null, name: null, done: 1, late: 1 },
          ],
        },
        { id: null, name: null, done: 1, late: 0, subcategories: [] },
      ],
    });
    expect(await metrics(ana, date)).toMatchObject({ done: 4, late: 0 });
    expect(await metrics(ana, addDays(date, -1))).toMatchObject({ done: 0, late: 1 });
    await ana.get(`/task-categories/metrics?from=${date}&to=${addDays(date, 366)}`).expect(400);
  });
});

describe('atraso (TAR-07)', () => {
  it('avisa uma vez, com as tarefas do período juntas, e só as que ficaram abertas', async () => {
    const ana = await app.person();
    const date = addDays(await today(ana), 1);
    const first = await create(ana, { title: 'Ligar', date, period: 'morning' });
    await create(ana, { title: 'Pagar', date, time: '09:00' });
    const done = await create(ana, { title: 'Feita', date, period: 'morning' });
    await create(ana, { title: 'De tarde', date, period: 'afternoon' });
    await ana.post(`/tasks/${done.id}/complete`);

    goTo(first.lateAt, -1_000);
    await app.work();
    expect(await lateNotices(ana)).toEqual([]);
    goTo(first.lateAt);
    await app.work();
    await app.work();
    expect(await lateNotices(ana)).toMatchObject([
      { title: '2 tarefas atrasadas', body: 'Ficaram da manhã: Pagar e Ligar.' },
    ]);

    // Mexer em uma tarefa que já atrasou não repete o aviso.
    await ana.post(`/tasks/${first.id}/complete`);
    await ana.post(`/tasks/${first.id}/reopen`);
    await app.work();
    expect(await lateNotices(ana)).toHaveLength(1);
  });

  it('não avisa de tarefa concluída, excluída ou levada para outro dia', async () => {
    const ana = await app.person();
    const date = addDays(await today(ana), 1);
    const [done, deleted, moved] = [
      await create(ana, { date }),
      await create(ana, { date }),
      await create(ana, { date }),
    ];
    await ana.post(`/tasks/${done.id}/complete`);
    await ana.delete(`/tasks/${deleted.id}`);
    const later = { date: addDays(date, 3), period: null, time: null, version: 1 };
    await ana.patch(`/tasks/${moved.id}/plan`, later).expect(200);
    goTo(done.lateAt);
    await app.work();
    expect(await lateNotices(ana)).toEqual([]);
  });

  it('refaz os avisos quando mudam os períodos, o fuso ou os módulos', async () => {
    const ana = await app.person();
    const date = addDays(await today(ana), 1);
    await create(ana, { title: 'Ligar', date, period: 'morning' });
    const due = async () =>
      (
        await app.sql<{ due_at: Date }>(
          `SELECT due_at FROM reminder WHERE user_id = $1 AND unique_key LIKE 'tarefas:%'`,
          [(await ana.get('/me')).body.id],
        )
      ).map((row) => row.due_at.toISOString());
    expect(await due()).toEqual([`${date}T15:00:00.000Z`]);

    const dayPeriods = { morningEnd: '10:00', afternoonEnd: '17:00' };
    await ana.patch('/me', { dayPeriods }).expect(200);
    expect((await ana.get('/me')).body.dayPeriods).toEqual(dayPeriods);
    expect(await due()).toEqual([`${date}T13:00:00.000Z`]);
    await ana.patch('/me', { timezone: 'America/Manaus' }).expect(200);
    expect(await due()).toEqual([`${date}T14:00:00.000Z`]);
    await ana.patch('/me', { modules: ['agenda'] }).expect(200);
    expect(await due()).toEqual([]);
    await ana
      .patch('/me', { dayPeriods: { morningEnd: '18:00', afternoonEnd: '12:00' } })
      .expect(400);
  });

  it('junta no mesmo aviso as tarefas criadas ao mesmo tempo', async () => {
    const ana = await app.person();
    const date = addDays(await today(ana), 1);
    const tasks = await Promise.all(
      ['A', 'B', 'C', 'D'].map((title) => create(ana, { title, date })),
    );
    goTo(tasks[0].lateAt);
    await app.work();
    expect(await lateNotices(ana)).toMatchObject([{ title: '4 tarefas atrasadas' }]);
  });
});

describe('repetir (TAR-08)', () => {
  it('cria os próximos 60 dias, e concluir uma não conclui as outras', async () => {
    const ana = await app.person();
    const start = await today(ana);
    const task = await create(ana, { date: start, repeat: DAILY });
    expect(task).toMatchObject({ date: start, repeat: DAILY });
    const all = await list(ana, start, addDays(start, 61));
    expect(all).toHaveLength(61);
    await ana.post(`/tasks/${task.id}/complete`).expect(200);
    const after = await list(ana, start, addDays(start, 61));
    expect(after.filter((t: { completedAt: string | null }) => t.completedAt)).toHaveLength(1);
  });

  it('continua criando ocorrências, sem repetir nenhuma', async () => {
    const other = await TestApp.start();
    try {
      const ana = await other.person();
      const start = await today(ana);
      await create(ana, { date: start, repeat: DAILY });
      other.clock.advance(5 * DAY);
      await Promise.all([other.runner.cleanup(), other.runner.cleanup()]);
      await other.runner.cleanup();
      const next = await list(ana, addDays(start, 50), addDays(start, 80));
      expect(datesOf(next)).toEqual(Array.from({ length: 16 }, (_, i) => addDays(start, 50 + i)));
    } finally {
      await other.stop();
    }
  });

  it('muda só uma ocorrência', async () => {
    const ana = await app.person();
    const start = await today(ana);
    await create(ana, { title: 'Treino', date: start, repeat: DAILY });
    const [, second] = await list(ana, start, addDays(start, 2));
    await ana
      .put(`/tasks/${second.id}`, { ...second, title: 'Descanso', scope: 'one' })
      .expect(200);
    expect(titles(await list(ana, start, addDays(start, 2)))).toEqual([
      'Treino',
      'Descanso',
      'Treino',
    ]);
    await ana.delete(`/tasks/${second.id}`).expect(204);
    expect(await list(ana, start, addDays(start, 2))).toHaveLength(2);
  });

  it('muda esta e as próximas, e mantém as anteriores e as concluídas', async () => {
    const ana = await app.person();
    const start = await today(ana);
    await create(ana, { title: 'Treino', date: start, repeat: DAILY });
    const [, second, , fourth] = await list(ana, start, addDays(start, 3));
    await ana.post(`/tasks/${fourth.id}/complete`);
    await ana
      .put(`/tasks/${second.id}`, {
        ...second,
        title: 'Corrida',
        time: '07:00',
        scope: 'following',
      })
      .expect(200);
    const week = await list(ana, start, addDays(start, 4));
    expect(titles(week)).toEqual(['Treino', 'Corrida', 'Corrida', 'Treino', 'Corrida']);
    expect(await list(ana, start, addDays(start, 61))).toHaveLength(61);
  });

  it('mantém o dia 31 ao mudar a repetição mensal em um mês curto', async () => {
    const other = await TestApp.start();
    try {
      const ana = await other.person();
      other.clock.advance(new Date('2027-01-31T15:00:00Z').getTime() - other.clock.now().getTime());
      await ana.signIn().expect(204);
      const repeat = { frequency: 'monthly', weekdays: [] };
      await create(ana, { date: '2027-01-31', repeat });
      const [short] = await list(ana, '2027-02-28');
      await ana
        .put(`/tasks/${short.id}`, { ...short, title: 'Nova', scope: 'following' })
        .expect(200);
      expect(datesOf(await list(ana, '2027-02-01', '2027-04-01'))).toEqual([
        '2027-02-28',
        '2027-03-31',
      ]);
    } finally {
      await other.stop();
    }
  });

  it('para de repetir, e excluir esta e as próximas mantém as anteriores', async () => {
    const ana = await app.person();
    const start = await today(ana);
    await create(ana, { title: 'A', date: start, repeat: DAILY });
    await create(ana, { title: 'B', date: start, repeat: DAILY });
    const second = (await list(ana, addDays(start, 1))) as { id: string; title: string }[];
    const [a, b] = ['A', 'B'].map((title) => second.find((task) => task.title === title));
    await ana.put(`/tasks/${a?.id}`, { ...a, repeat: null, scope: 'following' }).expect(200);
    await ana.delete(`/tasks/${b?.id}?scope=following`).expect(204);
    expect(titles(await list(ana, start, addDays(start, 61))).sort()).toEqual(['A', 'A', 'B']);
    await app.runner.cleanup();
    expect(await list(ana, start, addDays(start, 61))).toHaveLength(3);
  });

  it('transforma uma tarefa comum em repetição, nos dias da semana escolhidos', async () => {
    const ana = await app.person();
    const start = await today(ana);
    const task = await create(ana, { date: start });
    const repeat = { frequency: 'weekly', weekdays: [weekdayOf(addDays(start, 2))] };
    const edited = await ana.put(`/tasks/${task.id}`, { ...task, repeat }).expect(200);
    expect(edited.body).toMatchObject({ id: task.id, date: addDays(start, 2), repeat });
    expect(datesOf(await list(ana, start, addDays(start, 15)))).toEqual([
      addDays(start, 2),
      addDays(start, 9),
    ]);
  });

  it('pede o dia em que começa e pelo menos um dia da semana', async () => {
    const ana = await app.person();
    await ana.post('/tasks', { title: 'X', repeat: DAILY }).expect(422);
    const date = await today(ana);
    const old = addDays(date, -61);
    await ana.post('/tasks', { title: 'X', date: old, repeat: DAILY }).expect(422);
    const repeat = { frequency: 'weekly', weekdays: [] };
    await ana.post('/tasks', { title: 'X', date, repeat }).expect(400);
  });
});

describe('Hoje (GER-02)', () => {
  it('junta as tarefas do dia e as abertas de antes, no fuso da pessoa', async () => {
    const ana = await app.person();
    const date = await today(ana);
    await create(ana, { title: 'Às 10', date, time: '10:00' });
    await create(ana, { title: 'Às 8', date, time: '08:00' });
    await create(ana, { title: 'De ontem', date: addDays(date, -1) });
    const done = await create(ana, { title: 'Feita ontem', date: addDays(date, -1) });
    await ana.post(`/tasks/${done.id}/complete`);
    await create(ana, { title: 'Amanhã', date: addDays(date, 1) });
    const screen = (await ana.get('/today').expect(200)).body;
    expect([titles(screen.late), titles(screen.tasks)]).toEqual([['De ontem'], ['Às 8', 'Às 10']]);
  });

  it('não encontra uma tarefa que não existe', async () => {
    const ana = await app.person();
    await ana.post(`/tasks/${randomUUID()}/complete`).expect(404);
    await ana.get(`/projects/${randomUUID()}`).expect(404);
    app.clock.advance(HOUR);
  });
});
