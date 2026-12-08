import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { logActivity } from '../../shared/activity.js';
import { isUniqueViolation, type Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { emailSchema, nameSchema, newPasswordSchema } from '../../shared/validation.js';
import { emailTaken } from '../auth/auth.service.js';
import { hashPassword } from '../auth/password.js';
import { canManageRole } from '../auth/rbac.js';
import { toRole, type AuthContext } from '../auth/session.js';

const assignableRole = z.enum(['admin', 'manager']);

export const createMemberSchema = z.strictObject({
  fullName: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
  role: assignableRole,
});

export const updateMemberSchema = z
  .strictObject({
    role: assignableRole.optional(),
    status: z.enum(['active', 'disabled']).optional(),
  })
  .refine((v) => v.role !== undefined || v.status !== undefined, 'Нечего изменять');

export const resetPasswordSchema = z.strictObject({ password: newPasswordSchema });

const withUser = { user: true } satisfies Prisma.CompanyMemberInclude;

type MemberRow = Prisma.CompanyMemberGetPayload<{ include: typeof withUser }>;

const toDto = (m: MemberRow) => ({
  id: m.id,
  fullName: m.user.fullName,
  email: m.user.email,
  role: toRole(m.role),
  status: m.status.toLowerCase(),
  createdAt: m.createdAt,
});

const toDbRole = (role: 'admin' | 'manager') => (role === 'admin' ? 'ADMIN' : 'MANAGER');

const forbidden = () => new AppError(403, 'FORBIDDEN', 'Недостаточно прав');
const notFound = () => new AppError(404, 'NOT_FOUND', 'Сотрудник не найден');

/** Все операции ограничены компанией из сессии: companyId извне не принимается. */
export const membersService = (db: Db, auth: AuthContext) => {
  const { companyId } = auth;

  return {
    async list({ page, limit }: { page: number; limit: number }) {
      const where = { companyId };
      const [rows, total] = await db.$transaction([
        db.companyMember.findMany({
          where,
          include: withUser,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.companyMember.count({ where }),
      ]);
      return { items: rows.map(toDto), pageInfo: { page, limit, total } };
    },

    async create(input: z.infer<typeof createMemberSchema>) {
      if (!canManageRole(auth.role, input.role)) throw forbidden();
      const passwordHash = await hashPassword(input.password);
      try {
        const member = await db.companyMember.create({
          data: {
            role: toDbRole(input.role),
            company: { connect: { id: companyId } },
            user: {
              create: {
                email: input.email,
                fullName: input.fullName,
                passwordHash,
                mustChangePassword: true,
              },
            },
          },
          include: withUser,
        });
        return toDto(member);
      } catch (error) {
        if (isUniqueViolation(error)) throw emailTaken();
        throw error;
      }
    },

    /** Назначает временный пароль: сотрудник сменит его при следующем входе. */
    async resetPassword(memberId: string, password: string) {
      if (!z.uuid().safeParse(memberId).success) throw notFound();
      const target = await db.companyMember.findFirst({ where: { id: memberId, companyId } });
      if (!target) throw notFound();
      if (target.id === auth.memberId || !canManageRole(auth.role, toRole(target.role))) {
        throw forbidden();
      }
      const passwordHash = await hashPassword(password);
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: target.userId },
          data: { passwordHash, mustChangePassword: true },
        });
        await tx.session.deleteMany({ where: { member: { userId: target.userId } } });
        await logActivity(tx, auth, {
          entityType: 'member',
          entityId: target.id,
          action: 'member.password_reset',
        });
      });
    },

    async update(memberId: string, input: z.infer<typeof updateMemberSchema>) {
      if (!z.uuid().safeParse(memberId).success) throw notFound();
      return db.$transaction(async (tx) => {
        const target = await tx.companyMember.findFirst({ where: { id: memberId, companyId } });
        if (!target) throw notFound();
        if (target.id === auth.memberId) throw forbidden();
        if (!canManageRole(auth.role, toRole(target.role))) throw forbidden();
        if (input.role && !canManageRole(auth.role, input.role)) throw forbidden();

        // Условие по прежней роли защищает от параллельного изменения прав.
        const { count } = await tx.companyMember.updateMany({
          where: { id: target.id, companyId, role: target.role },
          data: {
            ...(input.role && { role: toDbRole(input.role) }),
            ...(input.status && { status: input.status === 'active' ? 'ACTIVE' : 'DISABLED' }),
          },
        });
        if (count !== 1) throw new AppError(409, 'CONFLICT', 'Данные изменились, обновите список');
        if (input.status === 'disabled') {
          await tx.session.deleteMany({ where: { memberId: target.id } });
        }
        return toDto(
          await tx.companyMember.findUniqueOrThrow({ where: { id: target.id }, include: withUser }),
        );
      });
    },
  };
};
