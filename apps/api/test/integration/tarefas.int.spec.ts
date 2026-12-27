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
/** O aviso sai às 8h do dia seguinte ao prazo: oito horas depois de a tarefa atrasar. */
const NOTICE = 8 * HOUR;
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
      items: [],
      date: null,
      period: null,
      time: null,
      dueDate: null,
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

  it('traz também as abertas que vencem nesses dias, sem repetir nem trazer as concluídas', async () => {
    const ana = await app.person();
    const [date, dueDate] = ['2027-03-10', '2027-03-15'];
    await create(ana, { title: 'Vence na semana', date, dueDate });
    await create(ana, { title: 'Só prazo', dueDate });
    await create(ana, { title: 'As duas coisas', date: '2027-03-16', dueDate });
    const done = await create(ana, { title: 'Concluída', date, dueDate });
    await ana.post(`/tasks/${done.id}/complete`).expect(200);
    const week = titles(await list(ana, '2027-03-15', '2027-03-21'));
    expect(week.sort()).toEqual(['As duas coisas', 'Só prazo', 'Vence na semana']);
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
    const unused = { icon: null, active: true, open: 0, done: 0, canDelete: true };
    expect((await ana.get('/task-categories')).body).toEqual([
      { ...unused, id: home, name: 'Lar', subcategories: [] },
      {
        ...unused,
        id: work,
        name: 'Trabalho',
        subcategories: [
          { ...unused, id: emails, name: 'E-mails' },
          { ...unused, id: meetings, name: 'Reuniões' },
        ],
      },
    ]);
    await ana.post('/task-categories', { name: ' ' }).expect(400);
    const deep = await ana.post('/task-categories', { name: 'X', parentId: meetings }).expect(422);
    expect(deep.body.fields[0].field).toBe('parentId');
  });

  it('guarda, troca e tira o ícone, e só aceita os da lista', async () => {
    const ana = await app.person();
    const { body } = await ana.post('/task-categories', { name: 'Lar', icon: 'casa' }).expect(201);
    const path = `/task-categories/${body.id}`;
    const icon = async () => (await ana.get('/task-categories')).body[0].icon;
    expect(await icon()).toBe('casa');
    // Quem só muda o nome não perde o ícone.
    await ana.put(path, { name: 'Casa' }).expect(200);
    expect(await icon()).toBe('casa');
    await ana.put(path, { name: 'Casa', icon: 'casal' }).expect(200);
    expect(await icon()).toBe('casal');
    await ana.put(path, { name: 'Casa', icon: 'foguete' }).expect(400);
    await ana.put(path, { name: 'Casa', icon: null }).expect(200);
    expect(await icon()).toBeNull();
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

  it('só exclui a categoria sem tarefas, e a que tem pode ser inativada', async () => {
    const ana = await app.person();
    const work = await add(ana, 'Trabalho');
    const meetings = await add(ana, 'Reuniões', work);
    const empty = await add(ana, 'Vazia', work);
    const date = await today(ana);
    const { id } = await create(ana, { date, categoryId: meetings });
    await create(ana, { date, categoryId: work, repeat: DAILY });
    const refused = async (category: string) =>
      (await ana.delete(`/task-categories/${category}`).expect(409)).body.code;
    expect(await refused(meetings)).toBe('category_in_use');
    await complete(ana, id);
    // Concluída, ela ainda é o histórico da categoria, e da categoria de cima também.
    expect([await refused(meetings), await refused(work)]).toEqual([
      'category_in_use',
      'category_in_use',
    ]);
    expect((await ana.get('/task-categories')).body).toMatchObject([
      {
        name: 'Trabalho',
        active: true,
        open: 1,
        done: 1,
        canDelete: false,
        subcategories: [
          { name: 'Reuniões', open: 0, done: 1, canDelete: false },
          { name: 'Vazia', open: 0, done: 0, canDelete: true },
        ],
      },
    ]);
    await ana.delete(`/task-categories/${empty}`).expect(204);
    // Na lixeira, a tarefa não segura mais a subcategoria.
    await ana.delete(`/tasks/${id}`).expect(204);
    await ana.delete(`/task-categories/${meetings}`).expect(204);
    expect((await ana.post(`/tasks/${id}/restore`).expect(200)).body.categoryId).toBe(work);
  });

  it('a inativa não recebe tarefas novas, mas fica nas que já tem e nas métricas', async () => {
    const ana = await app.person();
    const work = await add(ana, 'Trabalho');
    const meetings = await add(ana, 'Reuniões', work);
    const date = await today(ana);
    const task = await create(ana, { title: 'Antiga', date, categoryId: meetings });
    const other = await create(ana, { date });
    await ana.post(`/task-categories/${work}/deactivate`).expect(200);
    const content = { title: 'X', date, categoryId: meetings };
    for (const answer of [
      await ana.post('/tasks', content),
      await ana.put(`/tasks/${other.id}`, { ...content, version: 1 }),
      await ana.post('/task-categories', { name: 'Nova', parentId: work }),
    ]) {
      expect([answer.status, answer.body.code]).toEqual([422, 'validation_failed']);
    }
    await ana.put(`/tasks/${task.id}`, { ...content, version: 1 }).expect(200);
    await complete(ana, task.id);
    expect((await metrics(ana, date)).categories[0]).toMatchObject({ name: 'Trabalho', done: 1 });
    await ana.post(`/task-categories/${work}/activate`).expect(200);
    await create(ana, content);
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
  it('avisa uma vez, com as tarefas do mesmo prazo juntas, e só as que ficaram abertas', async () => {
    const ana = await app.person();
    const date = addDays(await today(ana), 1);
    const first = await create(ana, { title: 'Ligar', date, period: 'morning' });
    await create(ana, { title: 'Pagar', date, time: '09:00' });
    const done = await create(ana, { title: 'Feita', date, period: 'morning' });
    await create(ana, { title: 'Com mais prazo', date, dueDate: addDays(date, 2) });
    await ana.post(`/tasks/${done.id}/complete`);

    goTo(first.lateAt, NOTICE - 1_000);
    await app.work();
    expect(await lateNotices(ana)).toEqual([]);
    goTo(first.lateAt, NOTICE);
    await app.work();
    await app.work();
    expect(await lateNotices(ana)).toMatchObject([
      { title: '2 tarefas atrasadas', body: 'O prazo passou: Pagar e Ligar.' },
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
    goTo(done.lateAt, NOTICE);
    await app.work();
    expect(await lateNotices(ana)).toEqual([]);
  });

  it('refaz os avisos quando mudam o fuso ou os módulos, e não com os períodos', async () => {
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
    const after = addDays(date, 1);
    expect(await due()).toEqual([`${after}T11:00:00.000Z`]);

    const dayPeriods = { morningEnd: '10:00', afternoonEnd: '17:00' };
    await ana.patch('/me', { dayPeriods }).expect(200);
    expect((await ana.get('/me')).body.dayPeriods).toEqual(dayPeriods);
    expect(await due()).toEqual([`${after}T11:00:00.000Z`]);
    await ana.patch('/me', { timezone: 'America/Manaus' }).expect(200);
    expect(await due()).toEqual([`${after}T12:00:00.000Z`]);
    await ana.patch('/me', { modules: ['agenda'] }).expect(200);
    expect(await due()).toEqual([]);
    await ana
      .patch('/me', { dayPeriods: { morningEnd: '18:00', afternoonEnd: '12:00' } })
      .expect(400);
  });

  it('só atrasa depois do prazo, que não muda quando a tarefa vai para outro dia', async () => {
    const ana = await app.person();
    const date = await today(ana);
    const dueDate = addDays(date, 2);
    const task = await create(ana, { date, dueDate });
    const plain = await create(ana, { date });
    const tomorrow = { date: addDays(date, 1), period: null, time: null, version: 1 };
    const move = async (id: string) =>
      (await ana.patch(`/tasks/${id}/plan`, tomorrow).expect(200)).body;
    expect(await move(task.id)).toMatchObject({ dueDate, lateAt: task.lateAt });
    // Sem prazo escolhido, ele acompanha o dia.
    expect(new Date((await move(plain.id)).lateAt).getTime()).toBe(
      new Date(plain.lateAt).getTime() + DAY,
    );
    // Sem dia, ela guarda o prazo que tinha.
    const undated = { date: null, period: null, time: null, version: 2 };
    expect((await ana.patch(`/tasks/${plain.id}/plan`, undated).expect(200)).body).toMatchObject({
      date: null,
      dueDate: tomorrow.date,
    });
    await ana.delete(`/tasks/${plain.id}`);
    goTo(task.lateAt, -1_000);
    await app.work();
    expect(await lateNotices(ana)).toEqual([]);
    goTo(task.lateAt, NOTICE);
    await app.work();
    expect(await lateNotices(ana)).toHaveLength(1);
  });

  it('junta no mesmo aviso as tarefas criadas ao mesmo tempo', async () => {
    const ana = await app.person();
    const date = addDays(await today(ana), 1);
    const tasks = await Promise.all(
      ['A', 'B', 'C', 'D'].map((title) => create(ana, { title, date })),
    );
    goTo(tasks[0].lateAt, NOTICE);
    await app.work();
    expect(await lateNotices(ana)).toMatchObject([{ title: '4 tarefas atrasadas' }]);
  });
});

describe('resumo por e-mail', () => {
  const digests = async (browser: Browser) =>
    (await browser.mails()).filter(({ subject }) => subject.startsWith('Seu dia'));
  /** As 8h em São Paulo. */
  const morning = (day: string) => `${day}T11:00:00.000Z`;

  it('sai uma vez por dia, às 8h, com o que vence e o que atrasou', async () => {
    const ana = await app.person('Ana');
    const day = addDays(await today(ana), 1);
    await create(ana, { title: 'Atrasada', date: addDays(day, -1) });
    await create(ana, { title: 'De hoje', date: day });
    await create(ana, { title: 'Em <dois> dias', date: day, dueDate: addDays(day, 2) });
    await create(ana, { title: 'Longe', dueDate: addDays(day, 4) });
    await create(ana, { title: 'Sem prazo' });
    const done = await create(ana, { title: 'Feita', date: day });
    await ana.post(`/tasks/${done.id}/complete`).expect(200);

    goTo(morning(day), -60_000);
    expect(await digests(ana)).toEqual([]);
    goTo(morning(day));
    const [mail, ...others] = await digests(ana);
    expect(others).toEqual([]);
    expect(mail?.subject).toBe('Seu dia: 1 tarefa vence hoje, 1 a vencer, 1 atrasada');
    const yesterday = addDays(day, -1);
    // O e-mail viaja com o fim de linha do SMTP.
    const text = mail?.text.replaceAll('\r\n', '\n');
    expect(text).toContain('Vence hoje:\n- De hoje\n');
    expect(text).toContain('A vencer:\n- Em <dois> dias (em 2 dias)');
    expect(text).toContain(
      `Atrasadas:\n- Atrasada (${yesterday.slice(8)}/${yesterday.slice(5, 7)})`,
    );
    expect(mail?.html).not.toContain('<dois>');
    const shown = [...(mail?.html.matchAll(/cid:([^"]+)/g) ?? [])].map(([, cid]) => cid);
    expect(shown).toHaveLength(5);
    expect(mail?.images.toSorted()).toEqual(shown.toSorted());
    expect(text).not.toMatch(/Longe|Sem prazo|Feita/);
    expect(await digests(ana)).toHaveLength(1);
    goTo(morning(addDays(day, 1)));
    expect(await digests(ana)).toHaveLength(2);
  });

  it('não sai sem nada a avisar, desligado em Ajustes ou sem o módulo', async () => {
    const [free, off, without] = [await app.person(), await app.person(), await app.person()];
    const day = addDays(await today(off), 1);
    await create(free, { title: 'Sem prazo' });
    await create(off, { date: day });
    await create(without, { date: day });
    expect((await off.get('/me')).body.emailDigest).toBe(true);
    const changed = await off.patch('/me', { emailDigest: false }).expect(200);
    expect(changed.body.emailDigest).toBe(false);
    await without.patch('/me', { modules: ['agenda'] }).expect(200);
    goTo(morning(day));
    for (const person of [free, off, without]) expect(await digests(person)).toEqual([]);

    // Ligar de novo no meio do dia só vale a partir da manhã seguinte.
    await off.patch('/me', { emailDigest: true }).expect(200);
    expect(await digests(off)).toEqual([]);
    goTo(morning(addDays(day, 1)));
    expect(await digests(off)).toHaveLength(1);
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
      await create(ana, { date: start, dueDate: addDays(start, 2), repeat: DAILY });
      other.clock.advance(5 * DAY);
      await Promise.all([other.runner.cleanup(), other.runner.cleanup()]);
      await other.runner.cleanup();
      const found = await list(ana, addDays(start, 50), addDays(start, 80));
      // As dos dois dias anteriores vêm pelo prazo.
      const next = found.filter((t: { date: string }) => t.date >= addDays(start, 50));
      expect(datesOf(next)).toEqual(Array.from({ length: 16 }, (_, i) => addDays(start, 50 + i)));
      expect(next.at(-1).dueDate).toBe(addDays(start, 67));
    } finally {
      await other.stop();
    }
  });

  it('dá a cada vez o mesmo número de dias de prazo', async () => {
    const ana = await app.person();
    const date = await today(ana);
    const past = { title: 'X', date, dueDate: addDays(date, -1), repeat: DAILY };
    expect((await ana.post('/tasks', past).expect(422)).body.fields[0].field).toBe('dueDate');
    await create(ana, { date, dueDate: addDays(date, 2), repeat: DAILY });
    const all = await list(ana, date, addDays(date, 60));
    expect(all).toHaveLength(61);
    for (const task of all) expect(task.dueDate).toBe(addDays(task.date, 2));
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
  it('junta as tarefas do dia e as pendentes, no fuso da pessoa', async () => {
    const ana = await app.person();
    const date = await today(ana);
    await create(ana, { title: 'Às 10', date, time: '10:00' });
    await create(ana, { title: 'Às 8', date, time: '08:00' });
    await create(ana, { title: 'De ontem', date: addDays(date, -1) });
    const done = await create(ana, { title: 'Feita ontem', date: addDays(date, -1) });
    await ana.post(`/tasks/${done.id}/complete`);
    await create(ana, { title: 'Amanhã', date: addDays(date, 1) });
    await create(ana, { title: 'Vence hoje', date: addDays(date, 1), dueDate: date });
    await create(ana, { title: 'Sem dia', dueDate: date });
    await create(ana, { title: 'Vence depois', dueDate: addDays(date, 1) });
    const screen = (await ana.get('/today').expect(200)).body;
    expect([titles(screen.pending), titles(screen.tasks)]).toEqual([
      ['Sem dia', 'De ontem', 'Vence hoje'],
      ['Às 8', 'Às 10'],
    ]);
  });

  it('separa as que vencem em até três dias, na ordem do prazo e sem repetir', async () => {
    const ana = await app.person();
    const date = await today(ana);
    const [tomorrow, second, third, fourth] = [1, 2, 3, 4].map((n) => addDays(date, n));
    await create(ana, { title: 'Em três', dueDate: third });
    await create(ana, { title: 'Amanhã', date: second, dueDate: tomorrow });
    await create(ana, { title: 'Em quatro', dueDate: fourth });
    await create(ana, { title: 'Já no dia', date, dueDate: second });
    await create(ana, { title: 'Já pendente', date: addDays(date, -1), dueDate: second });
    await create(ana, { title: 'Só planejada', date: tomorrow });
    const done = await create(ana, { title: 'Concluída', dueDate: second });
    await ana.post(`/tasks/${done.id}/complete`).expect(200);
    const screen = (await ana.get('/today').expect(200)).body;
    expect(titles(screen.upcoming)).toEqual(['Amanhã', 'Em três']);
    expect(titles(screen.pending)).toEqual(['Já pendente']);
  });

  it('não encontra uma tarefa que não existe', async () => {
    const ana = await app.person();
    await ana.post(`/tasks/${randomUUID()}/complete`).expect(404);
    await ana.get(`/projects/${randomUUID()}`).expect(404);
    app.clock.advance(HOUR);
  });
});

describe('lista dentro da tarefa (TAR-11)', () => {
  const shopping = { items: [{ text: ' Arroz ', quantity: '5 kg' }, { text: 'Ovos' }] };

  it('guarda os itens na ordem e marca um de cada vez, sem concluir a tarefa', async () => {
    const ana = await app.person();
    const task = await create(ana, shopping);
    expect(task.items).toMatchObject([
      { text: 'Arroz', quantity: '5 kg', done: false },
      { text: 'Ovos', quantity: '', done: false },
    ]);
    const [rice, eggs] = task.items;
    const marks = [rice, eggs].map(({ id }) =>
      ana.patch(`/tasks/${task.id}/items/${id}`, { done: true }).expect(200),
    );
    await Promise.all(marks);
    const [both] = (await ana.get('/tasks/without-date')).body;
    expect(both.items).toEqual([
      { ...rice, done: true },
      { ...eggs, done: true },
    ]);
    expect(both.completedAt).toBeNull();
    const undone = await ana.patch(`/tasks/${task.id}/items/${rice.id}`, { done: false });
    expect(undone.body.items[0].done).toBe(false);
  });

  it('edita a lista sem perder o que já estava marcado', async () => {
    const ana = await app.person();
    const { id, items } = await create(ana, shopping);
    const marked = await ana.patch(`/tasks/${id}/items/${items[0].id}`, { done: true });
    const { version, items: now } = marked.body;
    const change = { title: 'Feira', version, items: [{ text: 'Café' }, now[0]] };
    const edited = (await ana.put(`/tasks/${id}`, change).expect(200)).body;
    expect(edited.items).toMatchObject([{ text: 'Café', done: false }, now[0]]);
    // Quem abriu a edição antes da marcação não a desfaz.
    await ana.put(`/tasks/${id}`, { ...change, version }).expect(409);
  });

  it('começa por fazer em cada repetição', async () => {
    const ana = await app.person();
    const date = await today(ana);
    const { id, items } = await create(ana, { ...shopping, date });
    const { version, items: marked } = (
      await ana.patch(`/tasks/${id}/items/${items[0].id}`, { done: true })
    ).body;
    const repeating = { title: 'Feira', version, date, items: marked, repeat: DAILY };
    await ana.put(`/tasks/${id}`, repeating).expect(200);
    const [first, second] = await list(ana, date, addDays(date, 1));
    expect(first.items[0].done).toBe(true);
    expect(second.items).toMatchObject([
      { text: 'Arroz', done: false },
      { text: 'Ovos', done: false },
    ]);
  });

  it('recusa item sem nome, lista grande demais e item que não existe', async () => {
    const ana = await app.person();
    const empty = await ana.post('/tasks', { title: 'X', items: [{ text: ' ' }] }).expect(400);
    expect(empty.body.fields[0].field).toBe('items.0.text');
    const many = Array.from({ length: 101 }, () => ({ text: 'X' }));
    await ana.post('/tasks', { title: 'X', items: many }).expect(400);
    const { id } = await create(ana, shopping);
    await ana.patch(`/tasks/${id}/items/${randomUUID()}`, { done: true }).expect(404);
  });

  it('exporta a lista em PDF, e só quando há uma', async () => {
    const ana = await app.person();
    const items = Array.from({ length: 60 }, (_, i) => ({ text: `Item ${i} 🛒`, quantity: '1' }));
    const date = await today(ana);
    const { id } = await create(ana, { title: '🛒', date, items });
    const pdf = await ana.get(`/tasks/${id}/checklist`).expect(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    const file = pdf.body as Buffer;
    expect(file.subarray(0, 5).toString()).toBe('%PDF-');
    expect(file.toString('latin1').match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(1);
    const { id: without } = await create(ana, {});
    await ana.get(`/tasks/${without}/checklist`).expect(404);
  });
});
