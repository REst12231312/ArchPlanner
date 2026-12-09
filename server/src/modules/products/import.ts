import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import type { AuthContext } from '../auth/session.js';
import { lookup, mapHeader, parseCsv, parseNumber, type Column } from './csv.js';
import { createProductSchema, updateProductSchema } from './products.schema.js';
import { productsService } from './products.service.js';

export const MAX_IMPORT_ROWS = 1000;

export interface ImportRow {
  line: number;
  name: string;
  action: 'create' | 'update' | 'error';
  errors: string[];
}

export interface ImportReport {
  applied: boolean;
  created: number;
  updated: number;
  failed: number;
  rows: ImportRow[];
}

const fail = (message: string) => new AppError(422, 'IMPORT_INVALID', message);

const LABELS: Record<Column, string> = {
  name: 'Название',
  brand: 'Производитель',
  sku: 'Артикул',
  category: 'Категория',
  saleUnit: 'Единица',
  price: 'Цена',
  packAreaM2: 'Площадь упаковки',
  waste: 'Запас',
  thicknessMm: 'Толщина',
  wearClass: 'Класс',
  availability: 'Наличие',
  description: 'Описание',
};

type Create = Parameters<ReturnType<typeof productsService>['create']>[0];
type Patch = Parameters<ReturnType<typeof productsService>['update']>[1];

/**
 * Разбирает CSV и, если `apply` истинно и ошибок нет, создаёт товары и обновляет существующие
 * (совпадение по артикулу). Пока в файле есть хотя бы одна ошибка, в каталоге ничего не меняется.
 */
export const importProducts = async (
  db: Db,
  auth: AuthContext,
  csv: string,
  apply: boolean,
): Promise<ImportReport> => {
  let table: string[][];
  try {
    table = parseCsv(csv);
  } catch {
    throw fail('Файл повреждён: не закрыта кавычка');
  }
  const [header, ...body] = table;
  if (!header) throw fail('Файл пустой');
  if (body.length > MAX_IMPORT_ROWS) {
    throw fail(`В файле больше ${MAX_IMPORT_ROWS} строк: разделите его на части`);
  }

  const index: Partial<Record<Column, number>> = {};
  header.forEach((title, i) => {
    const column = mapHeader(title);
    if (column && index[column] === undefined) index[column] = i;
  });
  const missingColumns = (['name', 'price'] as const).filter((c) => index[c] === undefined);
  if (missingColumns.length > 0) {
    throw fail(`Нет обязательных колонок: ${missingColumns.map((c) => LABELS[c]).join(', ')}`);
  }

  const skus = body
    .map((cells) => (index.sku === undefined ? '' : (cells[index.sku] ?? '').trim()))
    .filter(Boolean);
  const existing = new Set(
    (
      await db.product.findMany({
        where: { companyId: auth.companyId, sku: { in: skus } },
        select: { sku: true },
      })
    ).map((p) => p.sku),
  );

  const seen = new Set<string>();
  const plans: {
    row: ImportRow;
    create: Create | undefined;
    patch: Patch | undefined;
    sku: string;
  }[] = [];

  body.forEach((cells, i) => {
    const line = i + 2;
    const errors: string[] = [];
    const cell = (column: Column) =>
      index[column] === undefined ? '' : (cells[index[column]!] ?? '').trim();
    const fields: Record<string, unknown> = {};
    const number = (column: Column, key: string, scale = 1, decimals = 3) => {
      const raw = cell(column);
      if (!raw) return;
      const value = parseNumber(raw);
      if (value === null) errors.push(`${LABELS[column]}: ожидается число`);
      else fields[key] = Number((value * scale).toFixed(decimals));
    };
    const choice = (column: 'category' | 'saleUnit' | 'availability') => {
      const raw = cell(column);
      if (!raw) return;
      const value = lookup[column](raw);
      if (value === undefined) errors.push(`${LABELS[column]}: не понимаю значение «${raw}»`);
      else fields[column] = value;
    };

    for (const column of ['name', 'brand', 'sku', 'wearClass', 'description'] as const) {
      if (cell(column)) fields[column] = cell(column);
    }
    choice('category');
    choice('saleUnit');
    choice('availability');
    number('price', 'priceMinor', 100, 0);
    number('packAreaM2', 'packAreaM2');
    number('waste', 'defaultWastePercent', 1, 2);
    number('thicknessMm', 'thicknessMm', 1, 2);

    const sku = cell('sku');
    const duplicate = sku !== '' && seen.has(sku);
    if (duplicate) errors.push(`Артикул «${sku}» повторяется в файле`);
    if (sku) seen.add(sku);
    const updating = sku !== '' && existing.has(sku);

    let create: Create | undefined;
    let patch: Patch | undefined;
    if (errors.length === 0) {
      if (updating) {
        const parsed = updateProductSchema.safeParse(fields);
        if (parsed.success) patch = parsed.data;
        else
          errors.push(
            ...parsed.error.issues.map((x) => `${String(x.path[0])}: некорректное значение`),
          );
      } else {
        if (!fields.name) errors.push('Название: обязательное поле');
        if (!fields.priceMinor) errors.push('Цена: обязательное поле');
        if (!fields.category) errors.push('Категория: обязательное поле');
        if (fields.saleUnit === 'pack' && !fields.packAreaM2) {
          errors.push('Площадь упаковки: обязательна при продаже упаковками');
        }
        if (errors.length === 0) {
          const parsed = createProductSchema.safeParse({
            defaultWastePercent: 10,
            saleUnit: fields.packAreaM2 ? 'pack' : 'm2',
            ...fields,
          });
          if (parsed.success) create = parsed.data;
          else
            errors.push(
              ...parsed.error.issues.map((x) => `${String(x.path[0])}: некорректное значение`),
            );
        }
      }
    }
    plans.push({
      sku,
      create,
      patch,
      row: {
        line,
        name: cell('name') || sku || '—',
        action: errors.length > 0 ? 'error' : updating ? 'update' : 'create',
        errors,
      },
    });
  });

  const rows = plans.map((p) => p.row);
  const failed = rows.filter((r) => r.action === 'error').length;
  const report: ImportReport = {
    applied: false,
    created: rows.filter((r) => r.action === 'create').length,
    updated: rows.filter((r) => r.action === 'update').length,
    failed,
    rows,
  };
  if (!apply || failed > 0 || rows.length === 0) return report;

  const products = productsService(db, auth);
  for (const plan of plans) {
    try {
      if (plan.create) await products.create(plan.create);
      else if (plan.patch) {
        const current = await db.product.findFirstOrThrow({
          where: { companyId: auth.companyId, sku: plan.sku },
          select: { id: true },
        });
        await products.update(current.id, plan.patch);
      }
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      plan.row.action = 'error';
      plan.row.errors.push(error.message);
    }
  }
  const afterFailed = rows.filter((r) => r.action === 'error').length;
  return {
    applied: true,
    created: rows.filter((r) => r.action === 'create').length,
    updated: rows.filter((r) => r.action === 'update').length,
    failed: afterFailed,
    rows,
  };
};
