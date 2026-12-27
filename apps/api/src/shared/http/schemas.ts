import { z } from 'zod';

export const idParam = z.uuid('Identificador inválido.');
/** O NestJS transforma `Date` em texto ISO 8601 ao responder. */
export const dateTime = z.date().meta({ type: 'string', format: 'date-time' });
