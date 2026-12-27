import type { FieldCipher } from '../../../shared/crypto/field-cipher.js';
import type { ChecklistItem } from '../domain/checklist.js';

type Place = Parameters<FieldCipher['decrypt']>[1];

/** A lista inteira fica cifrada em um campo só. Tarefas criadas antes das listas não o têm. */
export const openItems = (cipher: FieldCipher, sealed: string | null, place: Place) =>
  sealed === null ? [] : (JSON.parse(cipher.decrypt(sealed, place)) as ChecklistItem[]);
