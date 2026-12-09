import { z } from 'zod';
import { listQuerySchema, nameSchema, optionalText } from '../../shared/validation.js';

export const CATEGORIES = ['laminate', 'vinyl', 'parquet', 'linoleum', 'other'] as const;
const saleUnit = z.enum(['pack', 'm2']);
const availability = z.enum(['in_stock', 'on_order']);

/** Верхние границы предварительные: подтвердить с магазинами (ТЗ, раздел 16). */
export const LIMITS = { priceMinor: 1_000_000_000_000, packAreaM2: 1000, wastePercent: 50 };

const fields = {
  name: nameSchema,
  brand: optionalText(100),
  sku: optionalText(64),
  category: z.enum(CATEGORIES),
  description: optionalText(2000),
  priceMinor: z.number().int().positive('Цена должна быть больше 0').max(LIMITS.priceMinor),
  saleUnit,
  packAreaM2: z.number().positive().max(LIMITS.packAreaM2).multipleOf(0.001).nullable(),
  defaultWastePercent: z.number().min(0).max(LIMITS.wastePercent).multipleOf(0.01),
  imageFileId: z.uuid().nullable(),
  textureFileId: z.uuid().nullable(),
  textureWidthM: z.number().min(0.01).max(20).multipleOf(0.001).nullable(),
  textureHeightM: z.number().min(0.01).max(20).multipleOf(0.001).nullable(),
  /** Отметка для менеджера, а не складской учёт: на расчёт не влияет. */
  availability,
  thicknessMm: z.number().min(0.1).max(100).multipleOf(0.01).nullable(),
  wearClass: optionalText(20),
};

export const createProductSchema = z.strictObject({
  ...fields,
  brand: fields.brand.default(null),
  sku: fields.sku.default(null),
  description: fields.description.default(null),
  packAreaM2: fields.packAreaM2.default(null),
  imageFileId: fields.imageFileId.default(null),
  textureFileId: fields.textureFileId.default(null),
  textureWidthM: fields.textureWidthM.default(null),
  textureHeightM: fields.textureHeightM.default(null),
  availability: availability.default('in_stock'),
  thicknessMm: fields.thicknessMm.default(null),
  wearClass: fields.wearClass.default(null),
});

export const updateProductSchema = z
  .strictObject({ ...fields, active: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Нечего изменять');

export const productQuerySchema = listQuerySchema.extend({
  saleUnit: saleUnit.optional(),
  category: z.enum(CATEGORIES).optional(),
  brand: z.string().trim().max(100).optional(),
  availability: availability.optional(),
  sort: z.enum(['name', 'price_asc', 'price_desc', 'new']).default('name'),
});

export type ProductInput = z.infer<typeof createProductSchema>;
