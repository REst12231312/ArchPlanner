import { t } from '../../i18n';
import { z } from 'zod';
import { name } from '../../shared/forms';
import { formatMoney, parseMoney } from '../../shared/money';
import { parseDimension } from '../../shared/room';

export const CATEGORIES = {
  laminate: t('Ламинат'),
  vinyl: t('Виниловое покрытие'),
  parquet: t('Паркет'),
  linoleum: t('Линолеум'),
  other: t('Другое'),
} as const;

export const SALE_UNITS = { pack: t('За упаковку'), m2: t('За м²') } as const;

export interface FileLinks {
  id: string;
  url: string;
  thumbUrl: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string | null;
  sku: string | null;
  category: keyof typeof CATEGORIES;
  description: string | null;
  priceMinor: number;
  saleUnit: keyof typeof SALE_UNITS;
  packAreaM2: number | null;
  defaultWastePercent: number;
  image: FileLinks | null;
  texture: FileLinks | null;
  textureWidthM: number | null;
  textureHeightM: number | null;
  active: boolean;
  updatedAt: string;
}

export const priceLabel = (p: Pick<Product, 'priceMinor' | 'saleUnit'>) =>
  `${formatMoney(p.priceMinor)} ${p.saleUnit === 'pack' ? t('/ упаковка') : t('/ м²')}`;

const price = z
  .string()
  .transform(parseMoney)
  .pipe(z.number({ error: t('Цена в тенге, например 5500 или 5500,50') }).positive(t('Больше 0')));

const decimal = (min: number, max: number) =>
  z
    .number({ error: t('Введите число') })
    .min(min, t('Минимум {0}', min))
    .max(max, t('Максимум {0}', max))
    .multipleOf(0.001, t('Не более 3 знаков после запятой'));

const optionalDecimal = (min: number, max: number) =>
  z
    .string()
    .transform((v) => (v.trim() === '' ? null : parseDimension(v)))
    .pipe(decimal(min, max).nullable());

export const productFormSchema = z
  .object({
    name,
    brand: z.string().max(100),
    sku: z.string().max(64),
    category: z.string(),
    description: z.string().max(2000),
    saleUnit: z.enum(['pack', 'm2']),
    priceMinor: price,
    packAreaM2: optionalDecimal(0.001, 1000),
    defaultWastePercent: z
      .string()
      .refine((v) => v.trim() !== '', t('Укажите запас, можно 0'))
      .transform(parseDimension)
      .pipe(decimal(0, 50)),
    textureWidthM: optionalDecimal(0.01, 20),
    textureHeightM: optionalDecimal(0.01, 20),
  })
  .refine((v) => v.saleUnit !== 'pack' || v.packAreaM2 !== null, {
    path: ['packAreaM2'],
    message: t('Укажите площадь упаковки'),
  })
  .refine((v) => (v.textureWidthM === null) === (v.textureHeightM === null), {
    path: ['textureHeightM'],
    message: t('Укажите обе стороны или ни одной'),
  });
