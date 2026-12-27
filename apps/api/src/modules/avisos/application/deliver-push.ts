import type { AvisosUnitOfWork, PushSender } from './ports.js';

export class DeliverPush {
  constructor(private readonly deps: { unitOfWork: AvisosUnitOfWork; sender: PushSender }) {}

  async execute(input: {
    userId: string;
    notificationId: string;
    subscriptionId: string;
  }): Promise<void> {
    const { unitOfWork, sender } = this.deps;
    const { devices, notices } = unitOfWork.stores;
    const { userId, notificationId, subscriptionId } = input;
    const [address, notice] = await Promise.all([
      devices.address(userId, subscriptionId),
      notices.find(userId, notificationId),
    ]);
    // Aparelho desconectado ou aviso apagado enquanto o envio esperava.
    if (!address || !notice) return;
    const payload = JSON.stringify({ id: notice.id, title: notice.title, body: notice.body });
    if ((await sender.send(address, payload)) === 'gone') {
      await devices.remove(userId, subscriptionId);
    }
  }
}
