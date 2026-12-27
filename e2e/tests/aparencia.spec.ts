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
  ] as const) {
    await ana.open(path, title);
    await expectAccessible(page);
    await expectNoSideScroll(page);
  }
});

test('a escolha do ícone é acessível e cabe na tela', async ({ ana, page }) => {
  await ana.signUp();
  await ana.confirm();
  await ana.signIn();
  await expect(ana.heading('Escolha seu ícone')).toBeVisible();
  await expectAccessible(page);
  await expectNoSideScroll(page);
});

for (const theme of ['Escuro', 'Claro']) {
  test(`telas do app são acessíveis no tema ${theme.toLowerCase()}`, async ({ ana, page }) => {
    await ana.enter();
    await ana.open('/ajustes', 'Ajustes');
    await ana.click(theme);
    for (const [path, title] of [
      ['/', 'Hoje'],
      ['/tarefas', 'Tarefas'],
      ['/avisos', 'Avisos'],
      ['/ajustes', 'Ajustes'],
      ['/sobre', 'Sobre'],
      ['/mais', 'Mais'],
    ] as const) {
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

test('a navegação chega a todos os módulos', async ({ ana, page, isMobile }) => {
  await ana.enter();
  const menu = page.getByRole('navigation', { name: 'Principal' });
  for (const title of ['Tarefas', 'Hábitos', 'Financeiro', 'Agenda', 'Segundo Cérebro']) {
    const hidden = isMobile && ['Agenda', 'Segundo Cérebro'].includes(title);
    if (hidden) await menu.getByRole('link', { name: 'Mais' }).click();
    const place = hidden ? page.getByRole('main') : menu;
    await place.getByRole('link', { name: title }).click();
    await expect(ana.heading(title)).toBeVisible();
  }
});
