// Compila a cada alteração e reinicia a API e o worker juntos.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const env = '../../.env';
if (!existsSync(env)) {
  console.error('Falta o .env. Rode `pnpm run setup` na raiz do repositório.');
  process.exit(1);
}
const node = (file) => [
  'node',
  ['--watch-path=dist', '--enable-source-maps', `--env-file=${env}`, file],
];
const commands = [
  ['npx', ['tsc', '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput']],
  node('dist/main.js'),
  node('dist/worker.js'),
];
const children = commands.map(([command, args]) => spawn(command, args, { stdio: 'inherit' }));
const stop = () => {
  for (const child of children) child.kill();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
