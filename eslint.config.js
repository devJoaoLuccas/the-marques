import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const noDatabase = {
  group: ['**/prisma/**'],
  message: 'O banco só é usado em infra/ e shared/. Crie um método na porta do módulo.',
};
const noFramework = {
  group: ['@nestjs/*', 'express', '**/infra/**'],
  message: 'Regras e casos de uso não conhecem o NestJS, o Express nem a infraestrutura.',
};
const restrict = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});
const MODULES = ['contas', 'avisos', 'tarefas', 'hoje'];
/** Um módulo não entra nas pastas internas de outro. */
const moduleRules = (name, others) => {
  const inside = others.map((other) => ({
    group: ['domain', 'application', 'infra'].map((layer) => `**/${other}/${layer}/**`),
    message: `O módulo ${name} só usa ${other}.public.ts, e não o interior de ${other}.`,
  }));
  const root = `apps/api/src/modules/${name}`;
  return [
    restrict([`${root}/**/*.ts`], inside),
    restrict([`${root}/{domain,application}/**/*.ts`], [...inside, noDatabase, noFramework]),
  ];
};

export default defineConfig(
  globalIgnores([
    '**/dist/',
    '**/coverage/',
    '**/playwright-report/',
    '**/test-results/',
    'apps/api/migrations/',
    'apps/api/src/prisma/contract.*',
    'packages/api-client/src/schema.d.ts',
  ]),
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/public/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [ts.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // O NestJS declara como classe opções que são só objetos.
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^_', argsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['apps/web/src/sw.ts'],
    languageOptions: {
      parserOptions: { projectService: false, project: './apps/web/tsconfig.sw.json' },
    },
  },
  {
    // PRO-01: tudo o que vai para uma coluna *_enc passa pela cifra.
    files: ['apps/api/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name=/^(create|createAll|updateAll|updateFirst|updateAndCount)$/] Property[key.name=/Enc$/]:not(:has(CallExpression[callee.property.name="encrypt"]))',
          message: 'Colunas *_enc só recebem o resultado de encrypt().',
        },
      ],
    },
  },
  ...MODULES.flatMap((name) =>
    moduleRules(
      name,
      MODULES.filter((other) => other !== name),
    ),
  ),
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    extends: [hooks.configs.flat['recommended-latest']],
  },
  {
    files: ['**/*.spec.{ts,tsx}', 'apps/*/test/**', 'e2e/**'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
);
