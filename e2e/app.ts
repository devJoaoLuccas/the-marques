import { randomUUID } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import { MAILPIT_URL } from './environment.ts';

export const PASSWORD = 'The-Marques!';

/** Espera o e-mail chegar ao Mailpit e devolve o link que veio nele. */
export async function linkFor(address: string, subject: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:"${address}" subject:"${subject}"`);
    const list = (await (await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`)).json()) as {
      messages: { ID: string }[];
    };
    const mail = (await (
      await fetch(`${MAILPIT_URL}/api/v1/message/${list.messages[0]?.ID}`)
    ).json()) as { Text: string };
    link = /https?:\/\/\S+/.exec(mail.Text)?.[0];
    expect(link).toBeTruthy();
  }).toPass({ timeout: 10_000 });
  return link ?? '';
}

/** Uma pessoa usando o app pelos rótulos que ela vê na tela. */
export class Person {
  readonly email = `e2e-${randomUUID()}@exemplo.com`;

  constructor(readonly page: Page) {}

  async open(path: string, title: string) {
    await this.page.goto(path);
    await expect(this.heading(title)).toBeVisible();
  }

  heading = (name: string) => this.page.getByRole('heading', { name, level: 1 });
  password = (label = 'Senha') => this.page.getByLabel(label, { exact: true });
  click = (name: string) => this.page.getByRole('button', { name, exact: true }).click();

  async signUp(name = 'Ana') {
    await this.open('/criar-conta', 'Criar conta');
    await this.page.getByLabel('Nome').fill(name);
    await this.page.getByLabel('E-mail').fill(this.email);
    await this.password().fill(PASSWORD);
    await this.password('Repita a senha').fill(PASSWORD);
    await this.click('Criar conta');
    await expect(this.heading('Confira seu e-mail')).toBeVisible();
  }

  async confirm() {
    await this.page.goto(await linkFor(this.email, 'Confirme seu e-mail'));
    await this.click('Confirmar e-mail');
    await expect(this.page.getByText('E-mail confirmado. Agora é só entrar.')).toBeVisible();
  }

  async signIn(password = PASSWORD) {
    await this.page.getByLabel('E-mail').fill(this.email);
    await this.password().fill(password);
    await this.click('Entrar');
  }

  /** As perguntas do primeiro acesso: pula o ícone e fica com todos os módulos. */
  async skipQuestions() {
    await expect(this.heading('Escolha seu ícone')).toBeVisible();
    await this.answer('Pular por enquanto');
    await expect(this.heading('O que você quer usar?')).toBeVisible();
    await this.answer('Usar todos');
  }

  /** Abrir outra tela antes de a resposta ser gravada faria a pergunta voltar. */
  async answer(button: string) {
    const saved = this.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
    await this.click(button);
    await saved;
  }

  /** Conta nova, já dentro do app. */
  async enter(name?: string) {
    await this.signUp(name);
    await this.confirm();
    await this.signIn();
    await this.skipQuestions();
    await expect(this.heading('Hoje')).toBeVisible();
  }
}

const byte = () => Math.floor(Math.random() * 256);

export const test = base.extend<{ ana: Person }>({
  // Cada teste vem de um IP: juntos, eles passariam do limite de e-mails por hora de um só.
  // eslint-disable-next-line no-empty-pattern -- o Playwright exige o objeto vazio.
  extraHTTPHeaders: async ({}, use) =>
    use({ 'X-Forwarded-For': `10.${byte()}.${byte()}.${byte()}` }),
  ana: async ({ page }, use) => use(new Person(page)),
});
export { expect };
