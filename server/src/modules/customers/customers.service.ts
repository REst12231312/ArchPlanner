import { z } from 'zod';
import type { Customer, Prisma } from '../../generated/prisma/client.js';
import type { Db } from '../../shared/db.js';
import { notFound, parseId } from '../../shared/ids.js';
import {
  emailSchema,
  nameSchema,
  optionalText,
  searchTerm,
  toSearchText,
} from '../../shared/validation.js';
import type { AuthContext } from '../auth/session.js';

const phone = z
  .union([
    z.literal(''),
    z
      .string()
      .trim()
      .regex(/^\+?[\d\s()-]{5,31}$/, 'Некорректный телефон'),
  ])
  .nullable()
  .transform((v) => v || null);

const email = z
  .union([z.literal(''), emailSchema])
  .nullable()
  .transform((v) => v || null);

const fields = { name: nameSchema, phone, email, notes: optionalText(2000) };

export const createCustomerSchema = z.strictObject({
  name: fields.name,
  phone: fields.phone.default(null),
  email: fields.email.default(null),
  notes: fields.notes.default(null),
});

export const updateCustomerSchema = z
  .strictObject({ ...fields, archived: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Нечего изменять');

const missing = 'Клиент не найден';

const toDto = (c: Customer) => ({
  id: c.id,
  name: c.name,
  phone: c.phone,
  email: c.email,
  notes: c.notes,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
  archivedAt: c.archivedAt,
});

const searchOf = (c: { name: string; phone: string | null; email: string | null }) =>
  // Цифры телефона добавлены отдельно, чтобы находить номер без скобок и пробелов.
  toSearchText(c.name, c.phone, c.phone?.replace(/\D/g, ''), c.email);

/** Клиенты не удаляются физически, только архивируются (ТЗ 3.3). */
export const customersService = (db: Db, auth: AuthContext) => {
  const { companyId } = auth;

  const find = async (rawId: unknown) => {
    const id = parseId(rawId, missing);
    const customer = await db.customer.findFirst({ where: { id, companyId } });
    if (!customer) throw notFound(missing);
    return customer;
  };

  return {
    async list(q: { page: number; limit: number; query: string; status: string }) {
      const where: Prisma.CustomerWhereInput = {
        companyId,
        ...(q.status === 'active' && { archivedAt: null }),
        ...(q.status === 'archived' && { archivedAt: { not: null } }),
        ...(q.query && { searchText: { contains: searchTerm(q.query) } }),
      };
      const [rows, total] = await db.$transaction([
        db.customer.findMany({
          where,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip: (q.page - 1) * q.limit,
          take: q.limit,
        }),
        db.customer.count({ where }),
      ]);
      return { items: rows.map(toDto), pageInfo: { page: q.page, limit: q.limit, total } };
    },

    async get(id: unknown) {
      return toDto(await find(id));
    },

    async create(input: z.infer<typeof createCustomerSchema>) {
      const data = { ...input, companyId, searchText: searchOf(input) };
      return toDto(await db.customer.create({ data }));
    },

    async update(rawId: unknown, patch: z.infer<typeof updateCustomerSchema>) {
      const current = await find(rawId);
      const { archived, ...changes } = patch;
      const next = {
        name: changes.name ?? current.name,
        phone: changes.phone !== undefined ? changes.phone : current.phone,
        email: changes.email !== undefined ? changes.email : current.email,
        notes: changes.notes !== undefined ? changes.notes : current.notes,
      };
      const updated = await db.customer.update({
        where: { id: current.id, companyId },
        data: {
          ...next,
          searchText: searchOf(next),
          ...(archived !== undefined && {
            archivedAt: archived ? (current.archivedAt ?? new Date()) : null,
          }),
        },
      });
      return toDto(updated);
    },
  };
};
