import { AppError } from '../../../shared/errors/app-error.js';

export const invalidField = (field: string, message: string) =>
  new AppError('validation_failed', 422, message, { fields: [{ field, message }] });

export const staleVersion = () =>
  new AppError(
    'stale_version',
    409,
    'Esta tarefa mudou em outro aparelho. Feche e abra de novo para ver a versão nova.',
  );
