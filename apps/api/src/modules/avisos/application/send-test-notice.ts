import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../shared/clock.js';
import type { AvisosUnitOfWork, ReminderSignal } from './ports.js';

/** Percorre o caminho completo de um lembrete real, em vez de falar direto com o navegador. */
export class SendTestNotice {
  constructor(
    private readonly deps: { unitOfWork: AvisosUnitOfWork; signal: ReminderSignal; clock: Clock },
  ) {}

  async execute(userId: string): Promise<void> {
    const { unitOfWork, signal, clock } = this.deps;
    const id = await unitOfWork.stores.reminders.create(userId, `teste:${randomUUID()}`, {
      title: 'Aviso de teste',
      body: 'Tudo certo. Os avisos do The Marques chegam neste aparelho.',
      dueAt: clock.now(),
    });
    await signal.due(id);
  }
}
