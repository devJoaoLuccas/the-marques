import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '../app.ts';

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

const expectNoSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('telas de conta são acessíveis e cabem na tela', async ({ ana, page }) => {
  for (const [path, title] of [
    ['/entrar', 'Entrar'],
    ['/criar-conta', 'Criar conta'],
    ['/recuperar-senha', 'Recuperar a senha'],
    ['/confirmar-email#token=x', 'Confirmar e-mail'],
    ['/nova-senha#token=x', 'Criar nova senha'],
    ['/ligar-google#token=x', 'Ligar o Google'],
    ['/nao-existe', 'Página não encontrada'],
  ] as const) {
    await ana.open(path, title);
    await expectAccessible(page);
    await expectNoSideScroll(page);
  }
});

test('as perguntas do primeiro acesso são acessíveis e cabem na tela', async ({ ana, page }) => {
  await ana.signUp();
  await ana.confirm();
  await ana.signIn();
  await expect(ana.heading('Escolha seu ícone')).toBeVisible();
  await expectAccessible(page);
  await expectNoSideScroll(page);
  await ana.answer('Pular por enquanto');
  await expect(ana.heading('O que você quer usar?')).toBeVisible();
  await page.getByRole('button', { name: /^Agenda/ }).click();
  await expectAccessible(page);
  await expectNoSideScroll(page);
});

// Em dois grupos, para cada teste ficar longe do limite de tempo.
const screens = {
  'telas do app': [
    ['/', 'Hoje'],
    ['/avisos', 'Avisos'],
    ['/perfil', 'Perfil'],
    ['/ajustes', 'Ajustes'],
    ['/sobre', 'Sobre'],
    ['/mais', 'Mais'],
  ],
  'telas de tarefas': [
    ['/tarefas', 'Tarefas'],
    ['/tarefas?ver=mes', 'Tarefas'],
    ['/tarefas/projetos', 'Projetos'],
    ['/tarefas/categorias', 'Categorias'],
    ['/tarefas?ver=lixeira', 'Tarefas'],
  ],
} as const;

for (const theme of ['Escuro', 'Claro']) {
  for (const [group, paths] of Object.entries(screens)) {
    test(`${group} são acessíveis no tema ${theme.toLowerCase()}`, async ({ ana, page }) => {
      // Tela alta: sem isto, a barra de baixo cobre um botão que só precisa rolar para aparecer.
      const { width = 1280 } = page.viewportSize() ?? {};
      await page.setViewportSize({ width, height: 2400 });
      await ana.enter();
      await ana.open('/ajustes', 'Ajustes');
      await ana.click(theme);
      for (const [path, title] of paths) {
        await ana.open(path, title);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('html')).toHaveAttribute(
          'data-theme',
          theme === 'Claro' ? 'light' : 'dark',
        );
        await expectAccessible(page);
        await expectNoSideScroll(page);
      }
    });
  }
}

test('as telas ocupam a largura toda, com o menu aberto ou recolhido', async ({
  ana,
  page,
  isMobile,
}) => {
  await ana.enter();
  const widths = isMobile ? [page.viewportSize()?.width ?? 0] : [768, 1024, 1440, 1920, 2560];
  const expectFull = async () => {
    const [content, main] = await page.evaluate(() => {
      const inner = document.querySelector('.main') as HTMLElement;
      const { paddingLeft, paddingRight } = getComputedStyle(inner);
      return [
        document.querySelector('.page')?.getBoundingClientRect().width ?? 0,
        inner.getBoundingClientRect().width - parseFloat(paddingLeft) - parseFloat(paddingRight),
      ] as const;
    });
    expect(Math.abs(content - main)).toBeLessThanOrEqual(1);
    await expectNoSideScroll(page);
  };
  for (const [path, title] of [
    ['/', 'Hoje'],
    ['/ajustes', 'Ajustes'],
  ] as const) {
    await ana.open(path, title);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expectFull();
    }
  }
  if (isMobile) return;

  const menu = page.locator('.sidebar');
  const open = (await menu.boundingBox())?.width ?? 0;
  await ana.click('Recolher menu');
  expect((await menu.boundingBox())?.width).toBeLessThan(open / 2);
  await expectFull();
  await expectAccessible(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible();
  await menu.getByRole('button', { name: 'Tarefas' }).click();
  await menu.getByRole('link', { name: 'Projetos' }).click();
  await expect(ana.heading('Projetos')).toBeVisible();
  await expectAccessible(page);
  await menu.getByRole('link', { name: 'Agenda' }).click();
  await expect(ana.heading('Agenda')).toBeVisible();
});

test('a navegação chega a todos os módulos', async ({ ana, page, isMobile }) => {
  await ana.enter();
  const menu = page.getByRole('navigation', { name: 'Principal' });
  for (const title of ['Tarefas', 'Hábitos', 'Financeiro', 'Agenda', 'Segundo Cérebro']) {
    const hidden = isMobile && ['Financeiro', 'Agenda', 'Segundo Cérebro'].includes(title);
    if (hidden) await menu.getByRole('link', { name: 'Mais' }).click();
    const place = hidden ? page.getByRole('main') : menu;
    const group = place.getByRole('button', { name: title, exact: true });
    if (title === 'Tarefas' && !isMobile) await group.click();
    await place.getByRole('link', { name: title }).click();
    await expect(ana.heading(title)).toBeVisible();
  }
  // As páginas de Tarefas: no menu lateral ou, no celular, em abas.
  await menu.getByRole(isMobile ? 'link' : 'button', { name: 'Tarefas' }).click();
  const pages = isMobile ? page.getByRole('navigation', { name: 'Páginas de Tarefas' }) : menu;
  for (const title of ['Projetos', 'Categorias']) {
    await pages.getByRole('link', { name: title }).click();
    await expect(ana.heading(title)).toBeVisible();
  }
});

test('os morcegos voam na troca de tela sem atrapalhar e param sozinhos', async ({
  ana,
  page,
  isMobile,
}) => {
  await ana.enter();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const moving = () =>
    page
      .locator('.bats')
      .evaluate(
        (bats) =>
          bats.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length,
      );
  const menu = page.locator(isMobile ? '.bottom-nav' : '.sidebar');
  if (!isMobile) await menu.getByRole('button', { name: 'Tarefas' }).click();
  await menu.getByRole('link', { name: 'Tarefas' }).click();
  await expect.poll(moving).toBeGreaterThan(0);
  // Troca de tela no meio do voo.
  await menu.getByRole('link', { name: 'Hábitos' }).click();
  await expect(ana.heading('Hábitos')).toBeVisible();
  await expectNoSideScroll(page);
  await expect.poll(moving).toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await menu.getByRole('link', { name: 'Hoje' }).click();
  await expect(ana.heading('Hoje')).toBeVisible();
  await expect(page.locator('.bats')).toBeHidden();
});
