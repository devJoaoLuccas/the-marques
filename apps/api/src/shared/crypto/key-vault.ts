import { randomBytes } from 'node:crypto';
import type { DbSession } from '../../prisma/db.js';
import { KEY_BYTES } from './envelope.js';
import { AccountFieldCipher, type FieldCipher } from './field-cipher.js';
import { LookupHasher } from './lookup-hasher.js';
import type { MasterKeyring, WrappedKey } from './master-keyring.js';

const LOOKUP_KEY_ID = 'default';
const userKeyContext = (userId: string) => ['user_key', userId];
const lookupKeyContext = ['lookup_key', LOOKUP_KEY_ID];

/** Único lugar que lê e grava chaves. Elas só existem abertas na memória do processo. */
export class KeyVault {
  private lookup: Promise<LookupHasher> | undefined;

  constructor(
    private readonly keyring: MasterKeyring,
    private readonly db: DbSession,
  ) {}

  /** Sorteia a chave de uma conta nova. Quem chama grava `wrapped` na mesma transação. */
  newUserCipher(userId: string): { fields: FieldCipher; wrapped: WrappedKey } {
    const key = randomBytes(KEY_BYTES);
    return {
      fields: new AccountFieldCipher(userId, key),
      wrapped: this.keyring.wrap(key, userKeyContext(userId)),
    };
  }

  async userCipher(db: DbSession, userId: string): Promise<FieldCipher> {
    const row = await db.orm.public.UserKey.first({ userId });
    if (!row) throw new Error('A conta não tem chave de criptografia.');
    return new AccountFieldCipher(userId, this.keyring.unwrap(row, userKeyContext(userId)));
  }

  /** A chave de procura não muda; por isso é lida uma vez por processo. */
  lookupHasher(): Promise<LookupHasher> {
    this.lookup ??= this.loadLookupHasher().catch((error: unknown) => {
      this.lookup = undefined;
      throw error;
    });
    return this.lookup;
  }

  private async loadLookupHasher(): Promise<LookupHasher> {
    const fresh = this.keyring.wrap(randomBytes(KEY_BYTES), lookupKeyContext);
    // Duas cópias da API podem subir juntas: só a primeira gravação vale.
    await this.db.execute(
      this.db.raw.sql`INSERT INTO lookup_key (id, wrapped_key, master_key_id)
        VALUES (${LOOKUP_KEY_ID}, ${fresh.wrappedKey}, ${fresh.masterKeyId})
        ON CONFLICT (id) DO NOTHING`
        .affectedCount()
        .build(),
    );
    const row = await this.db.orm.public.LookupKey.firstOrThrow({ id: LOOKUP_KEY_ID });
    return new LookupHasher(this.keyring.unwrap(row, lookupKeyContext));
  }

  /** Regrava só as chaves cifradas pela mestra anterior. Pode rodar de novo sem risco. */
  async rotate(batchSize = 500): Promise<number> {
    let rotated = 0;
    const lookup = await this.db.orm.public.LookupKey.first({ id: LOOKUP_KEY_ID });
    if (lookup && lookup.masterKeyId !== this.keyring.currentId) {
      await this.db.orm.public.LookupKey.where({ id: lookup.id }).updateFirst(
        this.keyring.rewrap(lookup, lookupKeyContext),
      );
      rotated += 1;
    }
    for (;;) {
      const rows = await this.db.orm.public.UserKey.where((k) =>
        k.masterKeyId.neq(this.keyring.currentId),
      )
        .limit(batchSize)
        .all();
      if (rows.length === 0) return rotated;
      for (const row of rows) {
        await this.db.orm.public.UserKey.where({ userId: row.userId }).updateFirst(
          this.keyring.rewrap(row, userKeyContext(row.userId)),
        );
        rotated += 1;
      }
    }
  }
}
