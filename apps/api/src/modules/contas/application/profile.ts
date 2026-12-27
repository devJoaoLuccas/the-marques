import { notFound } from '../../../shared/errors/app-error.js';
import { APP_MODULES } from '../domain/app-module.js';
import type { ContasUnitOfWork, ProfileChanges } from './ports.js';

export class Profile {
  constructor(private readonly deps: { unitOfWork: ContasUnitOfWork }) {}

  async get(userId: string) {
    const { accounts } = this.deps.unitOfWork.stores;
    const account = await accounts.findById(userId);
    if (!account) throw notFound();
    const { id, name, email, timezone, avatar, avatarAnswered, modules, dayPeriods, emailDigest } =
      account;
    return {
      id,
      name,
      email,
      timezone,
      avatar,
      askAvatar: avatar === null && !avatarAnswered,
      // Sem resposta, nada fica escondido.
      modules: modules.length > 0 ? modules : [...APP_MODULES],
      askModules: modules.length === 0,
      dayPeriods,
      emailDigest,
      signInMethods: await accounts.methods(userId),
    };
  }

  async update(userId: string, changes: ProfileChanges) {
    await this.deps.unitOfWork.transaction(async ({ accounts, announce }) => {
      await accounts.update(userId, changes);
      if (changes.timezone ?? changes.dayPeriods ?? changes.modules) {
        await announce.settingsChanged(userId);
      }
    });
    return this.get(userId);
  }
}
