import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Device, DeviceStore, PushAddress } from '../application/ports.js';

const at = (column: 'subscription_enc' | 'device_enc', recordId: string) => ({
  table: 'push_subscription',
  column,
  recordId,
});

export class PrismaDeviceStore implements DeviceStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async register(input: {
    userId: string;
    sessionId: string;
    device: string;
    address: PushAddress;
    now: Date;
  }): Promise<string> {
    const { userId, sessionId, device, address, now } = input;
    const endpointLookup = (await this.vault.lookupHasher()).hash(
      'push-endpoint',
      address.endpoint,
    );
    // Dois registros do mesmo navegador ao mesmo tempo esperam um pelo outro.
    await this.db.query(
      this.db.raw.sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${endpointLookup}, 1))`
        .returnsRow({ locked: 'pg/int4@1' })
        .build(),
    );
    await this.db.orm.public.PushSubscription.where({ endpointLookup }).deleteAndCount();
    // O navegador troca de endereço de tempos em tempos: cada sessão guarda só o atual.
    await this.db.orm.public.PushSubscription.where({ sessionId }).deleteAndCount();
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.PushSubscription.create({
      id,
      userId,
      sessionId,
      endpointLookup,
      subscriptionEnc: cipher.encrypt(JSON.stringify(address), at('subscription_enc', id)),
      deviceEnc: cipher.encrypt(device, at('device_enc', id)),
      createdAt: now,
    });
    return id;
  }

  async list(userId: string): Promise<Device[]> {
    const cipher = await this.vault.userCipher(this.db, userId);
    const rows = await this.db.orm.public.PushSubscription.where({ userId })
      .orderBy((s) => s.createdAt.asc())
      .all();
    return rows.map((row) => ({
      id: row.id,
      sessionId: row.sessionId,
      device: cipher.decrypt(row.deviceEnc, at('device_enc', row.id)),
      createdAt: row.createdAt,
    }));
  }

  async remove(userId: string, id: string): Promise<boolean> {
    return (
      (await this.db.orm.public.PushSubscription.where({ id, userId }).deleteAndCount()) > 0
    );
  }

  async address(userId: string, id: string): Promise<PushAddress | null> {
    const row = await this.db.orm.public.PushSubscription.where({ id, userId }).first();
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, userId);
    return JSON.parse(
      cipher.decrypt(row.subscriptionEnc, at('subscription_enc', id)),
    ) as PushAddress;
  }
}
