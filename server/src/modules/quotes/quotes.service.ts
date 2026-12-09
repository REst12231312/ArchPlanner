import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { logActivity } from '../../shared/activity.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { notFound, parseId } from '../../shared/ids.js';
import { errorFields, log } from '../../shared/log.js';
import { optionalText, searchTerm } from '../../shared/validation.js';
import type { AuthContext } from '../auth/session.js';
import { missingDetails, readDetails } from '../company/company.service.js';
import type { Storage } from '../files/storage.js';
import { MAX_DISCOUNT_PERCENT, quoteAmounts, type Extra } from './amounts.js';
import { renderQuote, type QuoteDocument } from './pdf.js';

export const VALIDITY_DAYS = 14;
const TIME_ZONE = 'Asia/Almaty';

const extra = z.strictObject({
  label: z.string().trim().min(1, 'Укажите, за что доплата').max(100),
  amountMinor: z.number().int().positive('Сумма должна быть больше 0').max(1_000_000_000_000),
});

/** Цены и состав материалов берутся только из сметы; задаются лишь скидка, доплаты и условия. */
export const createQuoteSchema = z.strictObject({
  estimateId: z.uuid(),
  terms: optionalText(1000).default(null),
  discountPercent: z.number().min(0).max(MAX_DISCOUNT_PERCENT).multipleOf(0.01).default(0),
  extras: z.array(extra).max(10).default([]),
  /** Предложение, взамен которого выпускается новая версия. Оно само не меняется. */
  revisionOfId: z.uuid().optional(),
});

type Input = z.infer<typeof createQuoteSchema>;

const noProject = 'Проект не найден';
const noQuote = 'Предложение не найдено';

export const quoteNumber = (n: number) => `КП-${String(n).padStart(6, '0')}`;

/** Календарная дата в Казахстане, ГГГГ-ММ-ДД. */
const localDate = (moment: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(moment);

const withDetails = {
  items: { orderBy: { id: 'asc' } },
  author: { select: { fullName: true } },
  revisionOf: { select: { id: true, number: true } },
} satisfies Prisma.QuoteInclude;

type QuoteRow = Prisma.QuoteGetPayload<{ include: typeof withDetails }>;

type Details = Pick<
  QuoteDocument,
  'projectName' | 'managerName' | 'terms' | 'room' | 'issuedOn' | 'validUntil'
> & { estimateVersion: number; logoFileId: string | null };

const quantity = (value: { toFixed: () => string }) =>
  value
    .toFixed()
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '');

const line = (item: {
  productSnapshotJson: unknown;
  quantity: { toFixed: () => string };
  unit: 'PACK' | 'M2';
  priceMinor: bigint;
  lineTotalMinor: bigint;
}) => {
  const product = item.productSnapshotJson as { name: string; sku: string | null };
  return {
    name: product.name,
    sku: product.sku,
    quantity: quantity(item.quantity),
    unit: item.unit === 'PACK' ? ('pack' as const) : ('m2' as const),
    priceMinor: Number(item.priceMinor),
    lineTotalMinor: Number(item.lineTotalMinor),
  };
};

/** Документ собирается только из снимков: каталог, клиент и реквизиты на него не влияют. */
const toDocument = (q: QuoteRow): QuoteDocument => {
  const details = q.detailsJson as unknown as Details;
  return {
    number: quoteNumber(q.number),
    revisionOf: q.revisionOf ? quoteNumber(q.revisionOf.number) : null,
    issuedOn: details.issuedOn,
    validUntil: details.validUntil,
    currency: q.currency,
    company: q.companySnapshotJson as unknown as QuoteDocument['company'],
    customer: q.customerSnapshotJson as unknown as QuoteDocument['customer'],
    projectName: details.projectName,
    managerName: details.managerName,
    terms: details.terms,
    room: details.room,
    items: q.items.map(line),
    subtotalMinor: Number(q.subtotalMinor),
    discountPercent: Number(q.discountPercent.toString()),
    discountMinor: Number(q.discountMinor),
    extras: q.extrasJson as unknown as Extra[],
    totalMinor: Number(q.totalMinor),
  };
};

const toDto = (q: QuoteRow) => ({
  id: q.id,
  projectId: q.projectId,
  estimateId: q.estimateId,
  revisionOfId: q.revisionOfId,
  status: q.status.toLowerCase(),
  createdAt: q.createdAt,
  createdByName: q.author.fullName,
  ...toDocument(q),
});

export const quotesService = (db: Db, storage: Storage, auth: AuthContext) => {
  const { companyId } = auth;

  const findProject = async (tx: Prisma.TransactionClient, rawId: unknown) => {
    const id = parseId(rawId, noProject);
    const project = await tx.project.findFirst({
      where: { id, companyId },
      include: { customer: true },
    });
    if (!project) throw notFound(noProject);
    return project;
  };

  const find = async (rawId: unknown) => {
    const id = parseId(rawId, noQuote);
    const quote = await db.quote.findFirst({ where: { id, companyId }, include: withDetails });
    if (!quote) throw notFound(noQuote);
    return quote;
  };

  const logoPng = async (fileId: string | null) => {
    if (!fileId) return null;
    const file = await db.fileAsset.findFirst({
      where: { id: fileId, companyId, purpose: 'COMPANY_LOGO' },
    });
    if (!file) return null;
    // PDF не поддерживает WebP.
    return sharp(await storage.get(file.storageKey))
      .png()
      .toBuffer();
  };

  /** Готовый PDF хранится как файл: повторное скачивание даёт тот же документ. */
  const ensurePdf = async (quote: QuoteRow): Promise<Buffer> => {
    if (quote.pdfFileId) {
      const file = await db.fileAsset.findFirstOrThrow({
        where: { id: quote.pdfFileId, companyId },
      });
      return storage.get(file.storageKey);
    }
    const { logoFileId } = quote.detailsJson as unknown as Details;
    const pdf = await renderQuote(toDocument(quote), await logoPng(logoFileId));
    const storageKey = `${companyId}/${randomUUID()}.pdf`;
    await storage.put(storageKey, pdf);
    const stored = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Quote" WHERE "id" = ${quote.id}::uuid FOR UPDATE`;
      const current = await tx.quote.findUniqueOrThrow({ where: { id: quote.id } });
      if (current.pdfFileId) return false;
      const file = await tx.fileAsset.create({
        data: {
          companyId,
          storageKey,
          mimeType: 'application/pdf',
          sizeBytes: pdf.length,
          checksum: createHash('sha256').update(pdf).digest('hex'),
          purpose: 'QUOTE_PDF',
        },
      });
      await tx.quote.update({ where: { id: quote.id }, data: { pdfFileId: file.id } });
      return true;
    });
    if (stored) return pdf;
    // Параллельный запрос успел раньше: отдаём его файл, свой удаляем.
    await storage.remove(storageKey);
    return ensurePdf(await find(quote.id));
  };

  /** Всё, что войдёт в документ. Один код для предпросмотра и для выпуска. */
  const prepare = async (tx: Prisma.TransactionClient, rawProjectId: unknown, input: Input) => {
    const project = await findProject(tx, rawProjectId);
    if (project.archivedAt) {
      throw new AppError(422, 'PROJECT_ARCHIVED', 'Проект в архиве: сначала восстановите его');
    }
    if (input.discountPercent > 0 && auth.role === 'manager') {
      throw new AppError(403, 'FORBIDDEN', 'Скидку может дать только владелец или администратор');
    }
    const estimate = await tx.estimate.findFirst({
      where: { id: input.estimateId, projectId: project.id },
      include: { items: true },
    });
    if (!estimate) throw notFound('Смета не найдена');
    const previous = input.revisionOfId
      ? await tx.quote.findFirst({
          where: { id: input.revisionOfId, projectId: project.id, companyId },
        })
      : null;
    if (input.revisionOfId && !previous) throw notFound(noQuote);

    const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });
    const amounts = quoteAmounts(estimate.totalMinor, input.discountPercent, input.extras);
    if (amounts.totalMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new AppError(422, 'CALCULATION_ERROR', 'Сумма слишком велика');
    }
    const now = new Date();
    const validUntil = new Date(now.getTime() + VALIDITY_DAYS * 24 * 60 * 60 * 1000);
    const { customer } = project;

    return {
      project,
      estimate,
      previous,
      amounts,
      missing: missingDetails(company.legalDetails),
      currency: company.currency,
      companySnapshot: { name: company.name, ...readDetails(company.legalDetails) },
      customerSnapshot: { name: customer.name, phone: customer.phone, email: customer.email },
      details: {
        projectName: project.name,
        managerName: auth.user.fullName,
        terms: input.terms,
        issuedOn: localDate(now),
        validUntil: localDate(validUntil),
        estimateVersion: estimate.version,
        logoFileId: company.logoFileId,
        room: estimate.inputSnapshotJson as Prisma.InputJsonObject,
      },
    };
  };

  return {
    /** Будущий документ без номера и без сохранения. */
    async preview(rawProjectId: unknown, input: Input) {
      return db.$transaction(async (tx) => {
        const p = await prepare(tx, rawProjectId, input);
        const document = {
          ...(p.details as unknown as Details),
          number: null,
          revisionOf: p.previous ? quoteNumber(p.previous.number) : null,
          currency: p.currency,
          company: p.companySnapshot,
          customer: p.customerSnapshot,
          items: p.estimate.items.map(line),
          subtotalMinor: Number(p.amounts.subtotalMinor),
          discountPercent: input.discountPercent,
          discountMinor: Number(p.amounts.discountMinor),
          extras: input.extras,
          totalMinor: Number(p.amounts.totalMinor),
        };
        return { document, missing: p.missing };
      });
    },

    async create(rawProjectId: unknown, input: Input) {
      const quote = await db.$transaction(async (tx) => {
        // Блокировка компании: номера не повторяются, реквизиты не меняются во время выпуска.
        await tx.$queryRaw`SELECT 1 FROM "Company" WHERE "id" = ${companyId}::uuid FOR UPDATE`;
        const p = await prepare(tx, rawProjectId, input);
        if (p.missing.length > 0) {
          throw new AppError(
            422,
            'COMPANY_DETAILS_REQUIRED',
            `Заполните реквизиты компании: ${p.missing.join(', ')}`,
          );
        }
        const last = await tx.quote.aggregate({ where: { companyId }, _max: { number: true } });
        const created = await tx.quote.create({
          data: {
            companyId,
            projectId: p.project.id,
            estimateId: p.estimate.id,
            revisionOfId: p.previous?.id ?? null,
            number: (last._max.number ?? 0) + 1,
            currency: p.currency,
            subtotalMinor: p.amounts.subtotalMinor,
            discountPercent: input.discountPercent,
            discountMinor: p.amounts.discountMinor,
            extrasMinor: p.amounts.extrasMinor,
            extrasJson: input.extras,
            totalMinor: p.amounts.totalMinor,
            companySnapshotJson: p.companySnapshot,
            customerSnapshotJson: p.customerSnapshot,
            detailsJson: p.details,
            createdBy: auth.userId,
            items: {
              create: p.estimate.items.map((item) => ({
                productSnapshotJson: item.productSnapshotJson as Prisma.InputJsonObject,
                quantity: item.quantity,
                unit: item.unit,
                packCount: item.packCount,
                priceMinor: item.priceMinor,
                lineTotalMinor: item.lineTotalMinor,
              })),
            },
          },
          include: withDetails,
        });
        await logActivity(tx, auth, {
          entityType: 'quote',
          entityId: created.id,
          action: 'quote.created',
          metadata: {
            number: created.number,
            totalMinor: Number(created.totalMinor),
            discountPercent: input.discountPercent,
          },
        });
        return created;
      });

      // Сбой генерации не отменяет выпуск: PDF будет создан при скачивании из тех же снимков.
      await ensurePdf(quote).catch((error: unknown) =>
        log('error', 'quote_pdf_failed', { quoteId: quote.id, ...errorFields(error) }),
      );
      return toDto(quote);
    },

    async list(rawProjectId: unknown, { page, limit }: { page: number; limit: number }) {
      const project = await findProject(db, rawProjectId);
      const where = { projectId: project.id, companyId };
      const [rows, total] = await db.$transaction([
        db.quote.findMany({
          where,
          include: withDetails,
          orderBy: { number: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.quote.count({ where }),
      ]);
      return { items: rows.map(toDto), pageInfo: { page, limit, total } };
    },

    /** Все предложения компании. Поиск по номеру, проекту и клиенту. */
    async listAll({ page, limit, query }: { page: number; limit: number; query: string }) {
      const digits = /^(?:кп-?)?0*(\d{1,9})$/i.exec(query)?.[1];
      const where: Prisma.QuoteWhereInput = {
        companyId,
        ...(query && {
          OR: [
            ...(digits ? [{ number: Number(digits) }] : []),
            { project: { searchText: { contains: searchTerm(query) } } },
            { project: { customer: { searchText: { contains: searchTerm(query) } } } },
          ],
        }),
      };
      const [rows, total] = await db.$transaction([
        db.quote.findMany({
          where,
          include: withDetails,
          orderBy: { number: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.quote.count({ where }),
      ]);
      return { items: rows.map(toDto), pageInfo: { page, limit, total } };
    },

    async get(rawId: unknown) {
      return toDto(await find(rawId));
    },

    async download(rawId: unknown) {
      const quote = await find(rawId);
      const data = await ensurePdf(quote);
      await logActivity(db, auth, {
        entityType: 'quote',
        entityId: quote.id,
        action: 'quote.pdf_downloaded',
      });
      return { data, number: quoteNumber(quote.number) };
    },
  };
};
