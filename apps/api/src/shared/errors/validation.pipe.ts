import { StandardSchemaValidationPipe } from '@nestjs/common';
import { AppError } from './app-error.js';

type Issues = readonly {
  message: string;
  path?: readonly (PropertyKey | { key: PropertyKey })[] | undefined;
}[];

const fieldName = (path: Issues[number]['path']) =>
  (path ?? []).map((part) => String(typeof part === 'object' ? part.key : part)).join('.');

export const createValidationPipe = () =>
  new StandardSchemaValidationPipe({
    exceptionFactory: (issues: Issues) =>
      new AppError('validation_failed', 400, 'Confira os campos destacados.', {
        fields: issues.map((issue) => ({ field: fieldName(issue.path), message: issue.message })),
      }),
  });
