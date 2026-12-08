import { t } from '../i18n';
import { z } from 'zod';

// Проверки для удобства пользователя; сервер повторяет их сам и является источником истины.
export const email = z
  .string()
  .trim()
  .pipe(z.email(t('Некорректный email')));
export const newPassword = z
  .string()
  .min(10, t('Пароль: минимум 10 символов'))
  .max(128, t('Пароль: максимум 128 символов'));
export const name = z
  .string()
  .trim()
  .min(2, t('Минимум 2 символа'))
  .max(200, t('Максимум 200 символов'));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, t('Введите пароль')),
  // Отмеченный флажок приходит из формы строкой «on», снятый не приходит вовсе.
  remember: z
    .string()
    .optional()
    .transform((v) => v === 'on'),
});
export const registerSchema = z.object({
  companyName: name,
  fullName: name,
  email,
  password: newPassword,
});
export const memberSchema = z.object({
  fullName: name,
  email,
  password: newPassword,
  role: z.enum(['admin', 'manager']),
});

export const fieldErrors = (error: z.ZodError): Record<string, string> =>
  Object.fromEntries(error.issues.map((i) => [i.path.join('.'), i.message]));
