import { createDb } from '../prisma/db.js';
import { loadEnv } from '../shared/config/env.js';
import { KeyVault } from '../shared/crypto/key-vault.js';
import { MasterKeyring } from '../shared/crypto/master-keyring.js';

const env = loadEnv();
const db = createDb(env.DATABASE_URL, { maxConnections: 1 });
try {
  const keyring = new MasterKeyring(env.MASTER_KEY, env.MASTER_KEY_PREVIOUS);
  const rotated = await new KeyVault(keyring, db).rotate();
  console.log(`Chave mestra ${keyring.currentId} em uso. Chaves regravadas: ${rotated}.`);
  console.log('Agora MASTER_KEY_PREVIOUS pode ser removida, e a API e o worker reiniciados.');
} finally {
  await db.close();
}
