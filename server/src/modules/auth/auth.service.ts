import { z } from 'zod';
import { isUniqueViolation, type Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { emailSchema, nameSchema, newPasswordSchema } from '../../shared/validation.js';
import { dummyHash, hashPassword, verifyPassword } from './password.js';

export const registerSchema = z.object({
  companyName: nameSchema,
  fullName: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Введите пароль').max(128),
  remember: z.boolean().default(false),
});

export const updateProfileSchema = z.strictObject({ fullName: nameSchema });

export const emailTaken = () => new AppError(409, 'EMAIL_TAKEN', 'Этот email уже зарегистрирован');

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль');

/** Компания, пользователь и membership владельца создаются в одной транзакции. */
export const register = async (db: Db, input: z.infer<typeof registerSchema>) => {
  const passwordHash = await hashPassword(input.password);
  try {
    return await db.$transaction(async (tx) => {
      const company = await tx.company.create({ data: { name: input.companyName } });
      const user = await tx.user.create({
        data: { email: input.email, fullName: input.fullName, passwordHash },
      });
      const member = await tx.companyMember.create({
        data: { companyId: company.id, userId: user.id, role: 'OWNER' },
      });
      return member.id;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw emailTaken();
    throw error;
  }
};

export const authenticate = async (
  db: Db,
  input: Pick<z.infer<typeof loginSchema>, 'email' | 'password'>,
) => {
  const user = await db.user.findUnique({
    where: { email: input.email },
    include: { memberships: { where: { status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } } },
  });
  const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash), input.password);
  const member = user?.memberships[0];
  if (!user || !valid || user.status !== 'ACTIVE' || !member) throw invalidCredentials();
  return member.id;
};
