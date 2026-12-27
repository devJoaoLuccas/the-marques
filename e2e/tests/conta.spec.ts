import { expect, linkFor, PASSWORD, Person, test } from '../app.ts';

test('cria a conta, confirma pelo e-mail, entra e sai', async ({ ana, page }) => {
  await ana.enter('Ana');
  await expect(page.getByText('Olá, Ana')).toBeVisible();

  await ana.open('/ajustes', 'Ajustes');
  await ana.click('Sair da conta');
  await expect(ana.heading('Entrar')).toBeVisible();
  await page.goBack();
  await expect(ana.heading('Entrar')).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('marques:dados'));
  expect(stored ?? '').not.toContain(ana.email);
});

test('explica o erro e leva o foco ao campo com problema', async ({ ana, page }) => {
  await ana.open('/criar-conta', 'Criar conta');
  await page.getByLabel('E-mail').fill('pessoa@exemplo');
  await page.getByLabel('Nome').fill('Ana');
  await expect(page.getByText('Digite um e-mail completo, como voce@exemplo.com.')).toBeVisible();
  await page.getByLabel('E-mail').fill(ana.email);
  await ana.password().fill('curta');
  await ana.click('Criar conta');
  await expect(page.getByText('Use 12 caracteres ou mais.')).toBeVisible();
  await expect(ana.password()).toBeFocused();
});

test('nega a entrada com senha errada sem dizer se a conta existe', async ({ ana, page }) => {
  await ana.open('/entrar', 'Entrar');
  await ana.signIn('senha errada');
  await expect(page.getByRole('alert')).toContainText('E-mail ou senha incorretos.');
  await expect(page.getByText('Acesso negado')).toBeVisible();
});

test('recupera a senha e desconecta o outro aparelho', async ({ ana, page, browser }) => {
  await ana.enter();
  const phone = await browser.newContext();
  const other = new Person(await phone.newPage());
  await other.open('/recuperar-senha', 'Recuperar a senha');
  await other.page.getByLabel('E-mail').fill(ana.email);
  await other.click('Enviar link');
  await expect(other.heading('Confira seu e-mail')).toBeVisible();

  await other.page.goto(await linkFor(ana.email, 'Crie uma nova senha'));
  await expect(other.page).toHaveURL(/\/nova-senha$/);
  await other.password('Nova senha').fill('Outra-senha-1');
  await other.password('Repita a nova senha').fill('Outra-senha-1');
  await other.click('Trocar a senha');
  await expect(other.page.getByText('Senha trocada. Entre com a nova senha.')).toBeVisible();

  await page.reload();
  await expect(ana.heading('Entrar')).toBeVisible();
  await ana.signIn('Outra-senha-1');
  await expect(ana.heading('Hoje')).toBeVisible();
  await phone.close();
});

test('volta para a tela que a pessoa tentou abrir', async ({ ana, page }) => {
  await ana.signUp();
  await ana.confirm();
  await page.goto('/financeiro');
  await expect(ana.heading('Entrar')).toBeVisible();
  await ana.signIn();
  await ana.skipAvatar();
  await expect(ana.heading('Financeiro')).toBeVisible();
});

test('desconecta outro aparelho pelos ajustes', async ({ ana, page, browser }) => {
  await ana.enter();
  const phone = await browser.newContext();
  const other = new Person(await phone.newPage());
  await other.open('/entrar', 'Entrar');
  await other.page.getByLabel('E-mail').fill(ana.email);
  await other.password().fill(PASSWORD);
  await other.click('Entrar');
  await expect(other.heading('Hoje')).toBeVisible();

  await ana.open('/ajustes', 'Ajustes');
  await page.getByRole('button', { name: /^Desconectar Chrome/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desconectar' }).click();
  await expect(page.getByText('Aparelho desconectado.')).toBeVisible();
  await other.page.reload();
  await expect(other.heading('Entrar')).toBeVisible();
  await phone.close();
});

test('avisa quando o link do e-mail não vale mais e envia outro', async ({ ana, page }) => {
  await ana.signUp();
  await page.goto('/confirmar-email#token=vencido');
  await ana.click('Confirmar e-mail');
  await expect(page.getByRole('alert')).toContainText('Este link venceu ou já foi usado.');
  await page.getByLabel('E-mail').fill(ana.email);
  await ana.click('Enviar novo link');
  await expect(ana.heading('Confira seu e-mail')).toBeVisible();
});

test('escolhe o ícone no primeiro acesso e não é perguntado de novo', async ({ ana, page }) => {
  await ana.signUp();
  await ana.confirm();
  await ana.signIn();
  await expect(ana.heading('Escolha seu ícone')).toBeVisible();
  await page.getByRole('button', { name: 'Coringa' }).click();
  await ana.click('Continuar');
  await expect(ana.heading('Hoje')).toBeVisible();
  await ana.open('/ajustes', 'Ajustes');
  await expect(page.getByRole('button', { name: 'Coringa' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('escolhe um ícone, que continua depois de abrir o app de novo', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/ajustes', 'Ajustes');
  const choice = page.getByRole('button', { name: 'Damian Wayne' });
  await choice.click();
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await ana.open('/', 'Hoje');
  await ana.open('/ajustes', 'Ajustes');
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
});
