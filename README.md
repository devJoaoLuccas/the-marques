# The Marques

Tarefas, hábitos, finanças, agenda e segundo cérebro em um só app. Já tem a fundação (contas, segurança dos dados, avisos e o app instalável) e o módulo de Tarefas. Os outros módulos entram nas próximas fases.

## Rodar na sua máquina

Você precisa do Node 24, do pnpm 12 e do Docker.

```bash
pnpm install
pnpm run setup   # cria o .env com chaves sorteadas
pnpm run dev     # sobe banco, fila, e-mail, API, worker e app
```

- App: http://localhost:5173
- E-mails enviados: http://localhost:8025

O botão do Google aparece quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estão no `.env`.

## Testes

| Comando                          | O que confere                                              |
| -------------------------------- | ---------------------------------------------------------- |
| `pnpm run lint`                  | Estilo, limites entre as camadas e uso da cifra            |
| `pnpm run typecheck`             | Tipos de todos os pacotes                                  |
| `pnpm run test:unit`             | Regras e telas, sem Docker                                 |
| `pnpm run test:int`              | API e worker com PostgreSQL, Redis e e-mail reais          |
| `pnpm run build && pnpm run e2e` | Fluxos no navegador, em tamanho de computador e de celular |

Os dois últimos precisam de `pnpm run dev:infra`. No primeiro uso, instale o navegador com `pnpm exec playwright install chromium`.

## Pastas

```
apps/api              API e worker, em NestJS
  src/modules/*       um módulo por assunto (contas, avisos, tarefas, hoje)
    domain            regras puras
    application       casos de uso e portas
    infra             banco, HTTP e serviços de fora
  src/shared          criptografia, envios, fila, erros
  migrations          mudanças do banco
apps/web              app em React
packages/api-client   tipos gerados do contrato da API
e2e                   testes no navegador
deploy                imagens, Compose de produção e backup
```

## Regras que o código segue

- A conta vem sempre da sessão, nunca do que o app envia. O teste de isolamento percorre todas as rotas e falha quando uma rota nova não foi classificada.
- Colunas `*_enc` guardam texto cifrado com a chave da conta. O lint recusa gravar nelas algo que não passou por `encrypt()`.
- E-mails e avisos são gravados no banco junto com o dado que os causou, e o worker entrega. Se o Redis cair, eles atrasam, mas não se perdem.

Ao mudar uma rota, rode `pnpm run contract`. Ao mudar `contract.prisma`, rode `pnpm --filter @marques/api run db:emit` e `pnpm --filter @marques/api run db:plan --name nome_da_mudanca`.

## Publicar

O passo a passo está em [docs/publicacao.md](docs/publicacao.md).

## Personagens

Projeto pessoal, sem uso comercial. Os ícones de usuário são imagens oficiais de personagens da DC, então ficam fora do Git enquanto o repositório for público. Coloque os arquivos `.webp` em `apps/web/public/avatares`, com os nomes que estão em `apps/api/src/modules/contas/domain/avatar.ts`. Sem eles, o app mostra a inicial.
