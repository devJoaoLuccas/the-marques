import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, Person, test } from '../app.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' }, timezoneId: 'America/Sao_Paulo' });

const main = (page: Page) => page.getByRole('main');
const slots = (page: Page, period: string) =>
  main(page).getByRole('group', { name: new RegExp(`, ${period}$`) });

async function create(ana: Person, title: string, more?: (dialog: Locator) => Promise<void>) {
  await main(ana.page).getByRole('button', { name: 'Nova tarefa', exact: true }).click();
  const dialog = ana.page.getByRole('dialog', { name: 'Nova tarefa' });
  await dialog.getByLabel('O que precisa ser feito').fill(title);
  await more?.(dialog);
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click();
  await expect(dialog).toBeHidden();
}

/** Abre o calendário do campo Dia e escolhe hoje. */
async function pickToday(page: Page, dialog: Locator) {
  await dialog.getByRole('button', { name: /^Dia / }).click();
  await page
    .getByRole('dialog', { name: 'Escolher: Dia' })
    .getByRole('button', { name: 'Hoje', exact: true })
    .click();
}

const today = (page: Page) =>
  page.evaluate(() => new Intl.DateTimeFormat('sv-SE').format(new Date()));

async function drag(page: Page, from: Locator, to: Locator) {
  await to.scrollIntoViewIfNeeded();
  await from.scrollIntoViewIfNeeded();
  const [start, end] = [await from.boundingBox(), await to.boundingBox()];
  if (!start || !end) throw new Error('A tarefa ou o destino não está na tela.');
  await page.mouse.move(start.x + 20, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(start.x + 40, start.y + 20, { steps: 4 });
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 8 });
  await page.mouse.up();
}

test('cria, conclui, exclui e recupera uma tarefa', async ({ ana, page }) => {
  await ana.enter();
  await ana.click('Adicionar em Tarde');
  const dialog = page.getByRole('dialog', { name: 'Nova tarefa' });
  await dialog.getByLabel('O que precisa ser feito').fill('Pagar a luz');
  // Limpar tira o dia, e o calendário o põe de volta sem fechar a janela.
  await dialog.getByRole('button', { name: /^Dia / }).click();
  await ana.click('Limpar');
  await expect(dialog.getByRole('button', { name: 'Dia Sem dia' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Dia Sem dia' }).press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await pickToday(page, dialog);
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click();
  await expect(page.getByText('0 de 1 feita')).toBeVisible();

  const saved = page.waitForResponse((r) => r.url().endsWith('/complete') && r.ok());
  await page.getByRole('checkbox', { name: 'Concluir Pagar a luz' }).click();
  await saved;
  await expect(page.getByText('1 de 1 feita.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Concluir Pagar a luz' })).toBeChecked();

  await ana.click('Opções de Pagar a luz');
  await page.getByRole('menuitem', { name: 'Excluir' }).click();
  await ana.click('Excluir tarefa');
  await expect(page.getByText('A tarefa foi para a lixeira.')).toBeVisible();
  await expect(page.getByText('Nada planejado para hoje.')).toBeVisible();
  await ana.open('/tarefas?ver=lixeira', 'Tarefas');
  await ana.click('Restaurar Pagar a luz');
  await expect(page.getByText('Lixeira vazia')).toBeVisible();
  await ana.open('/', 'Hoje');
  await expect(page.getByText('Pagar a luz', { exact: true })).toBeVisible();
});

test('replaneja arrastando, e volta ao lugar se não salvar', async ({ ana, page, isMobile }) => {
  test.skip(isMobile, 'O arraste por toque usa a mesma lógica, e o menu é testado no celular.');
  // A semana inteira na tela: sem isto, a página rola durante o arraste.
  await page.setViewportSize({ width: 1440, height: 1200 });
  await ana.enter();
  await ana.open('/tarefas', 'Tarefas');
  await create(ana, 'Ligar para o banco');
  const task = main(page).getByRole('button', { name: /^Ligar para o banco/ });

  await drag(page, task, slots(page, 'manhã').nth(2));
  await expect(slots(page, 'manhã').nth(2).getByText('Ligar para o banco')).toBeVisible();
  await expect(page.getByText('A tarefa voltou')).toBeHidden();
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect(slots(page, 'manhã').nth(2).getByText('Ligar para o banco')).toBeVisible();

  await page.route('**/plan', (route) => route.abort());
  await drag(page, task, slots(page, 'tarde').nth(3));
  await expect(page.getByText(/A tarefa voltou ao lugar\./)).toBeVisible();
  await expect(slots(page, 'manhã').nth(2).getByText('Ligar para o banco')).toBeVisible();
});

test('replaneja pela edição e pelo teclado', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/tarefas', 'Tarefas');
  await create(ana, 'Estudar');
  const task = main(page).getByRole('button', { name: /^Estudar/ });
  await task.click();
  const menu = page.getByRole('menu', { name: 'Estudar' });
  await expect(menu.getByRole('menuitem')).toHaveText(['Ver detalhes', 'Editar', 'Excluir']);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(task).toBeFocused();
  await task.click();
  await menu.getByRole('menuitem', { name: 'Editar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar tarefa' });
  await pickToday(page, dialog);
  await dialog.getByRole('button', { name: 'Salvar tarefa' }).click();
  await expect(slots(page, 'dia todo').getByText('Estudar')).toBeVisible();
  await page.waitForLoadState('networkidle');

  await main(page)
    .getByRole('button', { name: /^Estudar/ })
    .focus();
  const saved = page.waitForResponse((r) => r.url().endsWith('/plan') && r.ok());
  await page.keyboard.press('Shift+ArrowDown');
  await saved;
  await expect(slots(page, 'manhã').getByText('Estudar')).toBeVisible();
  await expect(main(page).getByRole('button', { name: /^Estudar/ })).toBeFocused();
});

test('mostra o mês, o andamento do projeto e a repetição', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/tarefas/projetos', 'Projetos');
  await ana.click('Novo projeto');
  await page.getByLabel('Nome do projeto').fill('Casa');
  await ana.click('Criar projeto');
  await page.getByRole('link', { name: /Casa/ }).click();
  await expect(page.getByText('sem tarefas ainda')).toBeVisible();
  await ana.click('Nova tarefa neste projeto');
  const dialog = page.getByRole('dialog', { name: 'Nova tarefa' });
  await dialog.getByLabel('O que precisa ser feito').fill('Pintar a parede');
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click();
  await page.getByRole('checkbox', { name: 'Concluir Pintar a parede' }).click();
  await expect(page.getByText('1 de 1 feita')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');

  await ana.open('/tarefas?ver=mes&dia=' + (await today(page)), 'Tarefas');
  await create(ana, 'Correr', async (form) => {
    await form.getByLabel('Repetir').selectOption('daily');
  });
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(page.getByRole('button', { name: /^15 de .*, 1 tarefa$/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Concluir Correr' })).toBeVisible();
});

test('organiza por categoria e guarda o histórico', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/tarefas/categorias', 'Categorias');
  await ana.click('Nova categoria');
  await page.getByLabel('Nome da categoria').fill('Trabalho');
  await ana.click('Financeiro');
  await ana.click('Criar categoria');
  const icon = main(page).getByRole('button', { name: 'Trabalho', exact: true }).locator('img');
  await expect(icon).toHaveAttribute('src', '/categorias/financeiro.svg');
  // O arquivo existe e o navegador conseguiu desenhar.
  await expect
    .poll(() => icon.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(0);
  await ana.click('Nova subcategoria em Trabalho');
  await page.getByLabel('Nome da subcategoria').fill('Reuniões');
  await ana.click('Criar subcategoria');
  await expect(page.getByRole('button', { name: 'Reuniões' })).toBeVisible();

  await ana.open('/tarefas?ver=mes', 'Tarefas');
  await create(ana, 'Alinhar o projeto', async (form) => {
    await form.getByLabel('Categoria').selectOption({ label: 'Trabalho › Reuniões' });
  });
  await expect(main(page).getByText('Categoria: Reuniões')).toBeVisible();
  const saved = page.waitForResponse((r) => r.url().endsWith('/complete') && r.ok());
  await page.getByRole('checkbox', { name: 'Concluir Alinhar o projeto' }).click();
  await saved;

  await ana.open('/tarefas/categorias', 'Categorias');
  // Com o histórico dela, a subcategoria só pode ser inativada.
  await main(page).getByRole('button', { name: 'Reuniões' }).click();
  await expect(page.getByRole('menuitem', { name: /^Excluir/ })).toBeDisabled();
  await page.getByRole('menuitem', { name: 'Inativar', exact: true }).click();
  await ana.click('Inativar');
  await expect(page.getByText('Subcategoria inativada.')).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Reuniões Inativa' })).toBeVisible();
  await main(page).getByRole('button', { name: 'Reuniões Inativa' }).click();
  await page.getByRole('menuitem', { name: 'Ver detalhes' }).click();
  await expect(page.getByRole('dialog').getByText('Tarefas concluídas')).toBeVisible();
});

test('cada pessoa só vê as próprias tarefas', async ({ ana, page, browser }) => {
  await ana.enter();
  await ana.open('/tarefas', 'Tarefas');
  await create(ana, 'Segredo da Ana');
  await expect(main(page).getByText('Segredo da Ana')).toBeVisible();

  const context = await browser.newContext();
  const bia = new Person(await context.newPage());
  await bia.enter('Bia');
  await bia.open('/tarefas', 'Tarefas');
  await expect(bia.page.getByText('O que você ainda não planejou fica aqui.')).toBeVisible();
  await expect(bia.page.getByText('Segredo da Ana')).toBeHidden();
  await context.close();
});

test('sem internet, dá para ler e não para salvar', async ({ ana, page, context }) => {
  await ana.enter();
  await ana.open('/tarefas', 'Tarefas');
  await create(ana, 'Ler offline');
  await expect(main(page).getByText('Ler offline')).toBeVisible();
  await context.setOffline(true);
  await expect(main(page).getByText('Ler offline')).toBeVisible();
  await main(page).getByRole('button', { name: 'Nova tarefa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Criar tarefa' })).toBeDisabled();
});

test('edita uma tarefa que se repete, só nela ou também nas próximas', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/tarefas?ver=mes', 'Tarefas');
  await create(ana, 'Correr', async (form) => {
    await form.getByLabel('Repetir').selectOption('daily');
  });
  const edit = async (from: string, to: string, scope: string) => {
    await ana.click(`Opções de ${from}`);
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    const form = page.getByRole('dialog', { name: 'Editar tarefa' });
    await form.getByRole('button', { name: scope }).click();
    await form.getByLabel('O que precisa ser feito').fill(to);
    await form.getByRole('button', { name: 'Salvar tarefa' }).click();
    await expect(form).toBeHidden();
    await expect(main(page).getByText(to).last()).toBeVisible();
  };
  await edit('Correr', 'Caminhar', 'Só nesta');
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(page.getByRole('checkbox', { name: 'Concluir Correr' })).toBeVisible();
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  await edit('Caminhar', 'Nadar', 'Nesta e nas próximas');
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(page.getByRole('checkbox', { name: 'Concluir Nadar' })).toBeVisible();
});

test('cria uma lista, marca os itens e exporta em PDF', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/tarefas', 'Tarefas');
  await create(ana, 'Feira', async (dialog) => {
    await pickToday(page, dialog);
    await dialog.getByRole('button', { name: 'Criar lista' }).click();
    const list = page.getByRole('dialog', { name: 'Criar lista' });
    await page.keyboard.type('Arroz');
    await list.getByLabel('Quantidade do item 1').fill('5 kg');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Ovos');
    const editor = await new AxeBuilder({ page }).include('dialog').analyze();
    expect(editor.violations).toEqual([]);
    await list.getByRole('button', { name: 'Pronto' }).click();
    await expect(dialog.getByText('2 itens: Arroz, Ovos')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Editar lista' })).toBeFocused();
  });
  await ana.open('/', 'Hoje');
  await expect(page.getByText('Lista: 0 de 2')).toBeVisible();
  await ana.click('Opções de Feira');
  await page.getByRole('menuitem', { name: 'Ver detalhes' }).click();
  const details = page.getByRole('dialog', { name: 'Feira' });
  await details.getByRole('checkbox', { name: 'Arroz 5 kg' }).check();
  await expect(details.getByText('1 de 2')).toBeVisible();
  const [accessible, file] = [
    await new AxeBuilder({ page }).include('dialog').analyze(),
    page.waitForEvent('download'),
  ];
  expect(accessible.violations).toEqual([]);
  await details.getByRole('button', { name: 'Exportar em PDF' }).click();
  expect((await file).suggestedFilename()).toBe('Feira.pdf');

  await details.getByRole('checkbox', { name: 'Ovos' }).click();
  const question = page.getByRole('dialog', { name: 'Concluir a tarefa?' });
  await question.getByRole('button', { name: 'Concluir', exact: true }).click();
  await expect(page.getByText('Lista: 2 de 2')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Concluir Feira' })).toBeChecked();
});

test('mostra o prazo no calendário e o que está a vencer no Hoje', async ({
  ana,
  page,
  isMobile,
}) => {
  await ana.enter();
  await page.evaluate(async () => {
    const day = (days: number) =>
      new Intl.DateTimeFormat('sv-SE').format(new Date(Date.now() + days * 86_400_000));
    const empty = { notes: '', items: [], projectId: null, categoryId: null, period: null };
    for (const [title, date, dueDate] of [
      ['Imposto', null, day(2)],
      ['Relatório', day(0), day(0)],
      ['Aluguel', day(1), day(0)],
    ]) {
      const body = JSON.stringify({ ...empty, title, date, dueDate, time: null, repeat: null });
      const headers = { 'Content-Type': 'application/json' };
      const saved = await fetch('/api/v1/tasks', { method: 'POST', headers, body });
      if (!saved.ok) throw new Error(await saved.text());
    }
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A vencer' })).toBeVisible();
  await expect(page.getByText('Vence em 2 dias')).toBeVisible();

  await ana.open('/tarefas', 'Tarefas');
  const flag = main(page).getByRole('button', { name: /^Prazo:\s*Aluguel$/ });
  await expect(flag).toBeVisible();
  const week = await new AxeBuilder({ page }).include('main').analyze();
  expect(week.violations).toEqual([]);
  await flag.click();
  await expect(page.getByRole('dialog', { name: 'Aluguel' })).toBeVisible();
  await ana.click('Fechar');

  await ana.open('/tarefas?ver=mes', 'Tarefas');
  await expect(page.getByRole('button', { name: /, hoje, 1 tarefa, 1 prazo$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vence hoje' })).toBeVisible();
  const flags = page.locator('.cal-event.is-due');
  await expect(flags.first()).toBeVisible();
  // No celular cabe só a bandeira.
  await expect(flags.first().getByText('Aluguel')).toBeVisible({ visible: !isMobile });
  const month = await new AxeBuilder({ page }).include('main').analyze();
  expect(month.violations).toEqual([]);
});
