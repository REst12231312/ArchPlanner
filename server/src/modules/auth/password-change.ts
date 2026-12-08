import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { newPasswordSchema } from '../../shared/validation.js';
import { hashPassword, verifyPassword } from './password.js';
import type { AuthContext } from './session.js';

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, 'Введите текущий пароль').max(128),
    newPassword: newPasswordSchema,
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    message: 'Новый пароль должен отличаться',
  });

/** Смена своего пароля. Остальные сессии пользователя завершаются, текущая остаётся. */
export const changePassword = async (
  db: Db,
  auth: AuthContext,
  input: z.infer<typeof changePasswordSchema>,
) => {
  const user = await db.user.findUniqueOrThrow({ where: { id: auth.userId } });
  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    const message = 'Текущий пароль неверен';
    throw new AppError(422, 'WRONG_PASSWORD', message, [{ path: 'currentPassword', message }]);
  }
  const passwordHash = await hashPassword(input.newPassword);
  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false },
    }),
    db.session.deleteMany({
      where: { member: { userId: user.id }, id: { not: auth.sessionId } },
    }),
  ]);
};

/**
 * Восстановление без почтового сервиса (например, владелец забыл пароль): выполняет тот, у кого есть
 * доступ к серверу. Возвращает одноразовый временный пароль.
 */
export const resetPasswordByEmail = async (db: Db, email: string) => {
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) return null;
  const temporary = randomBytes(12).toString('base64url');
  const passwordHash = await hashPassword(temporary);
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: true } }),
    db.session.deleteMany({ where: { member: { userId: user.id } } }),
  ]);
  return temporary;
};
