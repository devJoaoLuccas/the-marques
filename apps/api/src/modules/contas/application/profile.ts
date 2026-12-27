import { notFound } from '../../../shared/errors/app-error.js';
import type { ContasUnitOfWork, ProfileChanges } from './ports.js';

export class Profile {
  constructor(private readonly deps: { unitOfWork: ContasUnitOfWork }) {}

  async get(userId: string) {
    const { accounts } = this.deps.unitOfWork.stores;
    const account = await accounts.findById(userId);
    if (!account) throw notFound();
    const { id, name, email, timezone, avatar } = account;
    return { id, name, email, timezone, avatar, signInMethods: await accounts.methods(userId) };
  }

  async update(userId: string, changes: ProfileChanges) {
    await this.deps.unitOfWork.transaction(({ accounts }) => accounts.update(userId, changes));
    return this.get(userId);
  }
}
