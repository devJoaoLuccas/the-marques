import { defineConfig, devices } from '@playwright/test';
import { API_PORT, APP_URL } from './environment.ts';

const ci = Boolean(process.env['CI']);

export default defineConfig({
  testDir: './tests',
  outputDir: '../test-results',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: 2,
  reporter: ci
    ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]]
    : 'list',
  use: {
    baseURL: APP_URL,
    // O Chromium completo. A versão reduzida não mostra notificações.
    channel: 'chromium',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node e2e/start-server.mjs',
      cwd: '..',
      url: `http://localhost:${API_PORT}/health`,
      env: { APP_URL, PORT: String(API_PORT) },
      stdout: 'pipe',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      command: 'pnpm --filter @marques/web run preview --port 4173 --strictPort',
      cwd: '..',
      url: APP_URL,
      env: { API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});
