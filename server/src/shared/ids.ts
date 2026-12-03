import { z } from 'zod';
import { AppError } from './errors.js';

/** Невалидный, несуществующий и чужой ID дают одинаковый ответ 404. */
export const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);

export const parseId = (value: unknown, message: string): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound(message);
  return parsed.data;
};
