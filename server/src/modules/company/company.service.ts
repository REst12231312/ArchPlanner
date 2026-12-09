import { z } from 'zod';
import type { Company, Prisma } from '../../generated/prisma/client.js';
import { logActivity } from '../../shared/activity.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { emailSchema, nameSchema, optionalText } from '../../shared/validation.js';
import type { AuthContext } from '../auth/session.js';
import { fileLinks } from '../files/files.service.js';

const orEmpty = <T extends z.ZodType<string>>(schema: T) =>
  z
    .union([z.literal(''), schema])
    .nullable()
    .transform((v) => v || null);

export const updateCompanySchema = z
  .strictObject({
    name: nameSchema,
    bin: orEmpty(
      z
        .string()
        .trim()
        .regex(/^\d{12}$/, 'БИН/ИИН — 12 цифр'),
    ),
    address: optionalText(300),
    phone: orEmpty(
      z
        .string()
        .trim()
        .regex(/^\+?[\d\s()-]{5,31}$/, 'Некорректный телефон'),
    ),
    email: orEmpty(emailSchema),
    logoFileId: z.uuid().nullable(),
    quoteValidityDays: z.number().int().min(1).max(90),
    defaultTerms: optionalText(1000),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Нечего изменять');

const detailsSchema = z.object({
  bin: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
});

export const readDetails = (json: unknown) => detailsSchema.parse(json ?? {});

/** Временный шаблон (ADR-013): без этих реквизитов предложение не выпускается. */
const REQUIRED = [
  ['bin', 'БИН/ИИН'],
  ['address', 'адрес'],
  ['phone', 'телефон'],
] as const;

export const missingDetails = (json: unknown) => {
  const details = readDetails(json);
  return REQUIRED.filter(([key]) => !details[key]).map(([, label]) => label);
};

const toDto = (c: Company) => ({
  name: c.name,
  currency: c.currency,
  ...readDetails(c.legalDetails),
  logo: c.logoFileId ? fileLinks(c.logoFileId) : null,
  quoteValidityDays: c.quoteValidityDays,
  defaultTerms: c.defaultTerms,
  missingForQuote: missingDetails(c.legalDetails),
});

export const companyService = (db: Db, auth: AuthContext) => {
  const { companyId } = auth;
  const find = (tx: Prisma.TransactionClient) =>
    tx.company.findUniqueOrThrow({ where: { id: companyId } });

  return {
    async get() {
      return toDto(await find(db));
    },

    async update(patch: z.infer<typeof updateCompanySchema>) {
      return db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "Company" WHERE "id" = ${companyId}::uuid FOR UPDATE`;
        const current = await find(tx);
        const { name, logoFileId, quoteValidityDays, defaultTerms, ...details } = patch;
        if (logoFileId) {
          const logo = await tx.fileAsset.findFirst({
            where: { id: logoFileId, companyId, purpose: 'COMPANY_LOGO' },
          });
          if (!logo) {
            throw new AppError(422, 'INVALID_FILE', 'Файл не найден', [
              { path: 'logoFileId', message: 'Файл не найден' },
            ]);
          }
        }
        const updated = await tx.company.update({
          where: { id: companyId },
          data: {
            ...(name !== undefined && { name }),
            ...(logoFileId !== undefined && { logoFileId }),
            ...(quoteValidityDays !== undefined && { quoteValidityDays }),
            ...(defaultTerms !== undefined && { defaultTerms }),
            legalDetails: { ...readDetails(current.legalDetails), ...details },
          },
        });
        await logActivity(tx, auth, {
          entityType: 'company',
          entityId: companyId,
          action: 'company.updated',
          metadata: { fields: Object.keys(patch) },
        });
        return toDto(updated);
      });
    },
  };
};
