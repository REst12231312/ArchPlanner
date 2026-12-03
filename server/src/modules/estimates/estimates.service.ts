import { z } from 'zod';
import type { Prisma, Product } from '../../generated/prisma/client.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { notFound, parseId } from '../../shared/ids.js';
import type { AuthContext } from '../auth/session.js';
import { calculate, CALC_LIMITS, CalculationError, RULES_VERSION } from './calculator.js';

/** Цены, площади и итоги клиент не передаёт: сервер берёт их из своей БД (ТЗ 3.5). */
export const estimateSchema = z.strictObject({
  roomId: z.uuid(),
  productId: z.uuid(),
  wastePercent: z.number().min(0).max(CALC_LIMITS.wastePercent).multipleOf(0.01).optional(),
  /** Версия комнаты, которую видел пользователь. */
  roomVersion: z.number().int().positive().optional(),
});

type Input = z.infer<typeof estimateSchema>;

const noProject = 'Проект не найден';
const noEstimate = 'Смета не найдена';

const ruleViolation = (code: string, message: string, path: string) =>
  new AppError(422, code, message, [{ path, message }]);

const productSnapshot = (p: Product) => ({
  productId: p.id,
  name: p.name,
  brand: p.brand,
  sku: p.sku,
  category: p.category,
  saleUnit: p.saleUnit === 'PACK' ? ('pack' as const) : ('m2' as const),
  priceMinor: Number(p.priceMinor),
  packAreaM2: p.packAreaM2?.toString() ?? null,
  defaultWastePercent: p.defaultWastePercent.toString(),
});

const withDetails = {
  items: { orderBy: { id: 'asc' } },
  author: { select: { fullName: true } },
} satisfies Prisma.EstimateInclude;

type EstimateRow = Prisma.EstimateGetPayload<{ include: typeof withDetails }>;

/** Ответ строится только из снимков: изменения каталога и комнаты на него не влияют. */
const toDto = (e: EstimateRow) => ({
  id: e.id,
  projectId: e.projectId,
  roomId: e.roomId,
  version: e.version,
  createdAt: e.createdAt,
  createdByName: e.author.fullName,
  totalMinor: Number(e.totalMinor),
  input: e.inputSnapshotJson,
  items: e.items.map((item) => ({
    product: item.productSnapshotJson,
    quantity: item.quantity
      .toFixed()
      .replace(/(\.\d*?)0+$/, '$1')
      .replace(/\.$/, ''),
    unit: item.unit === 'PACK' ? 'pack' : 'm2',
    packCount: item.packCount,
    priceMinor: Number(item.priceMinor),
    lineTotalMinor: Number(item.lineTotalMinor),
  })),
});

export const estimatesService = (db: Db, auth: AuthContext) => {
  const { companyId } = auth;

  const findProject = async (tx: Prisma.TransactionClient, rawId: unknown) => {
    const id = parseId(rawId, noProject);
    const project = await tx.project.findFirst({ where: { id, companyId } });
    if (!project) throw notFound(noProject);
    return project;
  };

  const compute = async (tx: Prisma.TransactionClient, projectId: string, input: Input) => {
    const room = await tx.room.findFirst({
      where: { id: input.roomId, projectId, project: { companyId } },
    });
    if (!room) throw notFound('Комната не найдена');
    if (input.roomVersion !== undefined && input.roomVersion !== room.version) {
      throw new AppError(409, 'VERSION_CONFLICT', 'Комнату изменили: проверьте размеры', {
        currentVersion: room.version,
      });
    }
    const product = await tx.product.findFirst({
      where: { id: input.productId, companyId, active: true },
    });
    if (!product) {
      throw ruleViolation('INVALID_PRODUCT', 'Товар не найден или в архиве', 'productId');
    }

    const snapshot = productSnapshot(product);
    let result: ReturnType<typeof calculate>;
    try {
      result = calculate({
        lengthM: room.lengthM.toFixed(3),
        widthM: room.widthM.toFixed(3),
        wastePercent: String(input.wastePercent ?? snapshot.defaultWastePercent),
        saleUnit: snapshot.saleUnit,
        packAreaM2: snapshot.packAreaM2,
        priceMinor: product.priceMinor,
      });
    } catch (error) {
      if (error instanceof CalculationError) {
        throw ruleViolation('CALCULATION_ERROR', error.message, error.field);
      }
      throw error;
    }

    return {
      product: snapshot,
      result,
      input: {
        rulesVersion: RULES_VERSION,
        currency: auth.company.currency,
        roomName: room.name,
        roomVersion: room.version,
        lengthM: room.lengthM.toString(),
        widthM: room.widthM.toString(),
        heightM: room.heightM.toString(),
        areaM2: result.areaM2,
        wastePercent: result.wastePercent,
        wasteOverridden: Number(result.wastePercent) !== Number(snapshot.defaultWastePercent),
        areaWithWasteM2: result.areaWithWasteM2,
        coverageM2: result.coverageM2,
      },
    };
  };

  return {
    /** Расчёт без сохранения — тем же кодом, что и смета. */
    async preview(rawProjectId: unknown, input: Input) {
      return db.$transaction(async (tx) => {
        const project = await findProject(tx, rawProjectId);
        const { product, result, input: snapshot } = await compute(tx, project.id, input);
        return {
          input: snapshot,
          totalMinor: Number(result.totalMinor),
          items: [
            {
              product,
              quantity: result.quantity,
              unit: product.saleUnit,
              packCount: result.packCount,
              priceMinor: Number(result.priceMinor),
              lineTotalMinor: Number(result.totalMinor),
            },
          ],
        };
      });
    },

    async create(rawProjectId: unknown, input: Input) {
      return db.$transaction(async (tx) => {
        const project = await findProject(tx, rawProjectId);
        if (project.archivedAt) {
          throw new AppError(422, 'PROJECT_ARCHIVED', 'Проект в архиве: сначала восстановите его');
        }
        // Блокировка комнаты: размеры не меняются во время расчёта, номера смет не повторяются.
        await tx.$queryRaw`SELECT 1 FROM "Room" WHERE "id" = ${input.roomId}::uuid FOR UPDATE`;
        const { product, result, input: snapshot } = await compute(tx, project.id, input);
        const last = await tx.estimate.aggregate({
          where: { roomId: input.roomId },
          _max: { version: true },
        });
        const estimate = await tx.estimate.create({
          data: {
            projectId: project.id,
            roomId: input.roomId,
            version: (last._max.version ?? 0) + 1,
            inputSnapshotJson: snapshot,
            totalMinor: result.totalMinor,
            createdBy: auth.userId,
            items: {
              create: {
                productSnapshotJson: product,
                quantity: result.quantity,
                unit: product.saleUnit === 'pack' ? 'PACK' : 'M2',
                packCount: result.packCount,
                priceMinor: result.priceMinor,
                lineTotalMinor: result.totalMinor,
              },
            },
          },
          include: withDetails,
        });
        // Только черновик переходит в «Расчёт подготовлен»; более поздние статусы не откатываются.
        const moved = await tx.project.updateMany({
          where: { id: project.id, status: 'DRAFT' },
          data: { status: 'ESTIMATED', version: { increment: 1 } },
        });
        if (moved.count === 0) {
          await tx.project.update({ where: { id: project.id }, data: { updatedAt: new Date() } });
        }
        return toDto(estimate);
      });
    },

    async list(rawProjectId: unknown, { page, limit }: { page: number; limit: number }) {
      const project = await findProject(db, rawProjectId);
      const where = { projectId: project.id, project: { companyId } };
      const [rows, total] = await db.$transaction([
        db.estimate.findMany({
          where,
          include: withDetails,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.estimate.count({ where }),
      ]);
      return { items: rows.map(toDto), pageInfo: { page, limit, total } };
    },

    async get(rawId: unknown) {
      const id = parseId(rawId, noEstimate);
      const estimate = await db.estimate.findFirst({
        where: { id, project: { companyId } },
        include: withDetails,
      });
      if (!estimate) throw notFound(noEstimate);
      return toDto(estimate);
    },
  };
};
