import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { logActivity } from '../../shared/activity.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { notFound, parseId } from '../../shared/ids.js';
import { errorFields, log } from '../../shared/log.js';
import { optionalText } from '../../shared/validation.js';
import type { AuthContext } from '../auth/session.js';
import { missingDetails, readDetails } from '../company/company.service.js';
import type { Storage } from '../files/storage.js';
import { renderQuote, type QuoteDocument } from './pdf.js';

export const VALIDITY_DAYS = 14;
const TIME_ZONE = 'Asia/Almaty';

/** Цены и состав берутся только из сметы: изменить их при выпуске предложения нельзя. */
export const createQuoteSchema = z.strictObject({
  estimateId: z.uuid(),
  terms: optionalText(1000).default(null),
});

const noProject = 'Проект не найден';
const noQuote = 'Предложение не найдено';

export const quoteNumber = (n: number) => `КП-${String(n).padStart(6, '0')}`;

/** Календарная дата в Казахстане, ГГГГ-ММ-ДД. */
const localDate = (moment: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(moment);

const withDetails = {
  items: { orderBy: { id: 'asc' } },
  author: { select: { fullName: true } },
} satisfies Prisma.QuoteInclude;

type QuoteRow = Prisma.QuoteGetPayload<{ include: typeof withDetails }>;

type Details = Pick<
  QuoteDocument,
  'projectName' | 'managerName' | 'terms' | 'room' | 'issuedOn' | 'validUntil'
> & { estimateVersion: number; logoFileId: string | null };

/** Документ собирается только из снимков: каталог, клиент и реквизиты на него не влияют. */
const toDocument = (q: QuoteRow): QuoteDocument => {
  const details = q.detailsJson as unknown as Details;
  return {
    number: quoteNumber(q.number),
    issuedOn: details.issuedOn,
    validUntil: details.validUntil,
    currency: q.currency,
    company: q.companySnapshotJson as unknown as QuoteDocument['company'],
    customer: q.customerSnapshotJson as unknown as QuoteDocument['customer'],
    projectName: details.projectName,
    managerName: details.managerName,
    terms: details.terms,
    room: details.room,
    items: q.items.map((item) => {
      const product = item.productSnapshotJson as unknown as { name: string; sku: string | null };
      return {
        name: product.name,
        sku: product.sku,
        quantity: item.quantity
          .toFixed()
          .replace(/(\.\d*?)0+$/, '$1')
          .replace(/\.$/, ''),
        unit: item.unit === 'PACK' ? ('pack' as const) : ('m2' as const),
        priceMinor: Number(item.priceMinor),
        lineTotalMinor: Number(item.lineTotalMinor),
      };
    }),
    totalMinor: Number(q.totalMinor),
  };
};

const toDto = (q: QuoteRow) => ({
  id: q.id,
  projectId: q.projectId,
  estimateId: q.estimateId,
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

  return {
    async create(rawProjectId: unknown, input: z.infer<typeof createQuoteSchema>) {
      const quote = await db.$transaction(async (tx) => {
        const project = await findProject(tx, rawProjectId);
        if (project.archivedAt) {
          throw new AppError(422, 'PROJECT_ARCHIVED', 'Проект в архиве: сначала восстановите его');
        }
        const estimate = await tx.estimate.findFirst({
          where: { id: input.estimateId, projectId: project.id },
          include: { items: true },
        });
        if (!estimate) throw notFound('Смета не найдена');

        // Блокировка компании: номера не повторяются, реквизиты не меняются во время выпуска.
        await tx.$queryRaw`SELECT 1 FROM "Company" WHERE "id" = ${companyId}::uuid FOR UPDATE`;
        const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });
        const missing = missingDetails(company.legalDetails);
        if (missing.length > 0) {
          throw new AppError(
            422,
            'COMPANY_DETAILS_REQUIRED',
            `Заполните реквизиты компании: ${missing.join(', ')}`,
          );
        }

        const last = await tx.quote.aggregate({ where: { companyId }, _max: { number: true } });
        const now = new Date();
        const validUntil = new Date(now.getTime() + VALIDITY_DAYS * 24 * 60 * 60 * 1000);
        const { customer } = project;
        const created = await tx.quote.create({
          data: {
            companyId,
            projectId: project.id,
            estimateId: estimate.id,
            number: (last._max.number ?? 0) + 1,
            currency: company.currency,
            subtotalMinor: estimate.totalMinor,
            totalMinor: estimate.totalMinor,
            companySnapshotJson: { name: company.name, ...readDetails(company.legalDetails) },
            customerSnapshotJson: {
              name: customer.name,
              phone: customer.phone,
              email: customer.email,
            },
            detailsJson: {
              projectName: project.name,
              managerName: auth.user.fullName,
              terms: input.terms,
              issuedOn: localDate(now),
              validUntil: localDate(validUntil),
              estimateVersion: estimate.version,
              logoFileId: company.logoFileId,
              room: estimate.inputSnapshotJson as Prisma.InputJsonObject,
            },
            createdBy: auth.userId,
            items: {
              create: estimate.items.map((item) => ({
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
          metadata: { number: created.number, totalMinor: Number(created.totalMinor) },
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
