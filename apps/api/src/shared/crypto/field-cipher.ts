import { open, seal } from './envelope.js';

export interface FieldLocation {
  table: string;
  column: string;
  recordId: string;
}

/** Cifra os campos de uma conta. Um valor copiado para outro lugar não abre (PRO-03). */
export interface FieldCipher {
  encrypt(value: string, location: FieldLocation): string;
  decrypt(value: string, location: FieldLocation): string;
}

export class AccountFieldCipher implements FieldCipher {
  constructor(
    private readonly userId: string,
    private readonly key: Buffer,
  ) {}

  encrypt(value: string, location: FieldLocation): string {
    return seal(this.key, Buffer.from(value, 'utf8'), this.context(location));
  }

  decrypt(value: string, location: FieldLocation): string {
    return open(this.key, value, this.context(location)).toString('utf8');
  }

  private context({ table, column, recordId }: FieldLocation) {
    return [this.userId, table, column, recordId];
  }
}
