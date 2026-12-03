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

/** Необязательный текст: пустая строка и null очищают значение. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Максимум ${max} символов`)
    .nullable()
    .transform((v) => v || null);

export const listQuerySchema = paginationSchema.extend({
  query: z.string().trim().max(100).default(''),
  status: z.enum(['active', 'archived', 'all']).default('active'),
});

/** Значения для поиска без учёта регистра, не зависящего от локали БД. */
export const toSearchText = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join('\n').toLowerCase();

/** Prisma не экранирует маски LIKE: без этого «%» и «_» из строки поиска совпадают с чем угодно. */
export const searchTerm = (query: string) => query.toLowerCase().replace(/[\\%_]/g, '\\$&');
