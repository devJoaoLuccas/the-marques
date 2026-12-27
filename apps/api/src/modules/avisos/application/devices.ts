import type { Clock } from '../../../shared/clock.js';
import { AppError, notFound } from '../../../shared/errors/app-error.js';
import { isAllowedPushEndpoint } from '../domain/push-host.js';
import type { AvisosUnitOfWork, PushAddress } from './ports.js';

export class Devices {
  constructor(
    private readonly deps: {
      unitOfWork: AvisosUnitOfWork;
      clock: Clock;
      env: { PUSH_ALLOWED_HOSTS: string[] };
    },
  ) {}

  async register(input: {
    userId: string;
    sessionId: string;
    device: string;
    address: PushAddress;
  }): Promise<{ id: string }> {
    if (!isAllowedPushEndpoint(input.address.endpoint, this.deps.env.PUSH_ALLOWED_HOSTS)) {
      throw new AppError(
        'push_endpoint_rejected',
        422,
        'Este navegador usa um serviço de avisos que o The Marques não conhece.',
      );
    }
    const id = await this.deps.unitOfWork.transaction(({ devices }) =>
      devices.register({ ...input, now: this.deps.clock.now() }),
    );
    return { id };
  }

  list(userId: string) {
    return this.deps.unitOfWork.stores.devices.list(userId);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.deps.unitOfWork.stores.devices.remove(userId, id))) throw notFound();
  }
}
