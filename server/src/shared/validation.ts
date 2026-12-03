import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Некорректный email'));

export const newPasswordSchema = z
  .string()
  .min(10, 'Пароль: минимум 10 символов')
  .max(128, 'Пароль: максимум 128 символов');

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Минимум 2 символа')
  .max(200, 'Максимум 200 символов');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
