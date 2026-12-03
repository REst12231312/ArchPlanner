import type { z } from 'zod';
import type { Prisma, Product } from '../../generated/prisma/client.js';
import { isUniqueViolation, type Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { notFound, parseId } from '../../shared/ids.js';
import { searchTerm, toSearchText } from '../../shared/validation.js';
import type { AuthContext } from '../auth/session.js';
import { fileLinks, PURPOSES } from '../files/files.service.js';
import type { ProductInput, productQuerySchema, updateProductSchema } from './products.schema.js';

const missing = 'Товар не найден';

const number = (value: { toString(): string } | null) =>
  value === null ? null : Number(value.toString());

export const toDto = (p: Product) => ({
  id: p.id,
  name: p.name,
  brand: p.brand,
  sku: p.sku,
  category: p.category,
  description: p.description,
  priceMinor: Number(p.priceMinor),
  saleUnit: p.saleUnit === 'PACK' ? ('pack' as const) : ('m2' as const),
  packAreaM2: number(p.packAreaM2),
  defaultWastePercent: Number(p.defaultWastePercent.toString()),
  image: p.imageFileId ? fileLinks(p.imageFileId) : null,
  texture: p.textureFileId ? fileLinks(p.textureFileId) : null,
  textureWidthM: number(p.textureWidthM),
  textureHeightM: number(p.textureHeightM),
  active: p.active,
  updatedAt: p.updatedAt,
});

const ruleViolation = (code: string, message: string, path: string) =>
  new AppError(422, code, message, [{ path, message }]);

/** Правила, зависящие от нескольких полей: проверяются на итоговом состоянии товара. */
const assertRules = (p: ProductInput) => {
  if (p.saleUnit === 'pack' && p.packAreaM2 === null) {
    throw ruleViolation('PACK_AREA_REQUIRED', 'Укажите площадь упаковки', 'packAreaM2');
  }
  if ((p.textureWidthM === null) !== (p.textureHeightM === null)) {
    throw ruleViolation('TEXTURE_SIZE', 'Укажите обе стороны текстуры', 'textureWidthM');
  }
};

const toRow = (p: ProductInput) => ({
  ...p,
  priceMinor: BigInt(p.priceMinor),
  saleUnit: p.saleUnit === 'pack' ? ('PACK' as const) : ('M2' as const),
  searchText: toSearchText(p.name, p.brand, p.sku),
});

const fromDto = (p: ReturnType<typeof toDto>): ProductInput => ({
  name: p.name,
  brand: p.brand,
  sku: p.sku,
  category: p.category as ProductInput['category'],
  description: p.description,
  priceMinor: p.priceMinor,
  saleUnit: p.saleUnit,
  packAreaM2: p.packAreaM2,
  defaultWastePercent: p.defaultWastePercent,
  imageFileId: p.image?.id ?? null,
  textureFileId: p.texture?.id ?? null,
  textureWidthM: p.textureWidthM,
  textureHeightM: p.textureHeightM,
});

const skuTaken = () => {
  const message = 'Товар с таким SKU уже есть в каталоге';
  return new AppError(409, 'SKU_TAKEN', message, [{ path: 'sku', message }]);
};

export const productsService = (db: Db, auth: AuthContext) => {
  const { companyId } = auth;

  const assertFiles = async (tx: Prisma.TransactionClient, input: ProductInput) => {
    const refs = [
      ['imageFileId', input.imageFileId, PURPOSES.image],
      ['textureFileId', input.textureFileId, PURPOSES.texture],
    ] as const;
    for (const [path, id, purpose] of refs) {
      if (id && !(await tx.fileAsset.findFirst({ where: { id, companyId, purpose } }))) {
        throw ruleViolation('INVALID_FILE', 'Файл не найден', path);
      }
    }
  };

  const find = async (tx: Prisma.TransactionClient, rawId: unknown) => {
    const id = parseId(rawId, missing);
    const product = await tx.product.findFirst({ where: { id, companyId } });
    if (!product) throw notFound(missing);
    return product;
  };

  const onDuplicate = (error: unknown): never => {
    throw isUniqueViolation(error) ? skuTaken() : error;
  };

  return {
    async list(q: z.infer<typeof productQuerySchema>) {
      const where: Prisma.ProductWhereInput = {
        companyId,
        ...(q.status !== 'all' && { active: q.status === 'active' }),
        ...(q.saleUnit && { saleUnit: q.saleUnit === 'pack' ? 'PACK' : 'M2' }),
        ...(q.category && { category: q.category }),
        ...(q.query && { searchText: { contains: searchTerm(q.query) } }),
      };
      const [rows, total] = await db.$transaction([
        db.product.findMany({
          where,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip: (q.page - 1) * q.limit,
          take: q.limit,
        }),
        db.product.count({ where }),
      ]);
      return { items: rows.map(toDto), pageInfo: { page: q.page, limit: q.limit, total } };
    },

    async get(id: unknown) {
      return toDto(await find(db, id));
    },

    async create(input: ProductInput) {
      assertRules(input);
      return db
        .$transaction(async (tx) => {
          await assertFiles(tx, input);
          return toDto(await tx.product.create({ data: { ...toRow(input), companyId } }));
        })
        .catch(onDuplicate);
    },

    async update(rawId: unknown, patch: z.infer<typeof updateProductSchema>) {
      return db
        .$transaction(async (tx) => {
          const current = await find(tx, rawId);
          // Блокировка строки: правила проверяются на актуальном состоянии.
          await tx.$queryRaw`SELECT 1 FROM "Product" WHERE "id" = ${current.id}::uuid FOR UPDATE`;
          const { active, ...changes } = patch;
          const fresh = await find(tx, current.id);
          const next = { ...fromDto(toDto(fresh)), ...changes } as ProductInput;
          assertRules(next);
          await assertFiles(tx, next);
          const updated = await tx.product.update({
            where: { id: current.id, companyId },
            data: { ...toRow(next), ...(active !== undefined && { active }) },
          });
          return toDto(updated);
        })
        .catch(onDuplicate);
    },
  };
};
