// Cria o .env local com chaves sorteadas. Não toca em um .env que já existe.
import { createECDH, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const target = new URL('../.env', import.meta.url);
if (existsSync(target)) {
  console.log('.env já existe. Nada foi alterado.');
  process.exit(0);
}

const vapid = createECDH('prime256v1');
vapid.generateKeys();
const values = {
  MASTER_KEY: randomBytes(32).toString('hex'),
  VAPID_PUBLIC_KEY: vapid.getPublicKey('base64url'),
  VAPID_PRIVATE_KEY: vapid.getPrivateKey('base64url'),
};
const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
const content = example.replace(/^(\w+)=$/gm, (line, name) => `${name}=${values[name] ?? ''}`);
writeFileSync(target, content, { mode: 0o600 });
console.log('.env criado com chaves novas, só para uso local.');
