import { locale, t } from '../../i18n';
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

export const AVAILABILITY = { in_stock: t('В наличии'), on_order: t('Под заказ') } as const;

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
  availability: keyof typeof AVAILABILITY;
  thicknessMm: number | null;
  wearClass: string | null;
  pricePerM2Minor: number;
  active: boolean;
  updatedAt: string;
}

export const priceLabel = (p: Pick<Product, 'priceMinor' | 'saleUnit'>) =>
  `${formatMoney(p.priceMinor)} ${p.saleUnit === 'pack' ? t('/ упаковка') : t('/ м²')}`;

/** Короткие характеристики для карточки: только заполненные. */
export const characteristics = (
  p: Pick<Product, 'thicknessMm' | 'wearClass' | 'packAreaM2'>,
): [label: string, value: string][] =>
  [
    p.thicknessMm !== null && [t('Толщина'), t('{0} мм', p.thicknessMm.toLocaleString(locale))],
    p.wearClass && [t('Класс износостойкости'), t('класс {0}', p.wearClass)],
    p.packAreaM2 !== null && [
      t('Площадь упаковки'),
      t('{0} м² в уп.', p.packAreaM2.toLocaleString(locale)),
    ],
  ].filter(Boolean) as [string, string][];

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
    availability: z.enum(['in_stock', 'on_order']),
    thicknessMm: z
      .string()
      .transform((v) => (v.trim() === '' ? null : parseDimension(v)))
      .pipe(
        z
          .number({ error: t('Введите число') })
          .min(0.1, t('Минимум {0}', 0.1))
          .max(100, t('Максимум {0}', 100))
          .multipleOf(0.01, t('Не более 2 знаков после запятой'))
          .nullable(),
      ),
    wearClass: z.string().max(20),
  })
  .refine((v) => v.saleUnit !== 'pack' || v.packAreaM2 !== null, {
    path: ['packAreaM2'],
    message: t('Укажите площадь упаковки'),
  })
  .refine((v) => (v.textureWidthM === null) === (v.textureHeightM === null), {
    path: ['textureHeightM'],
    message: t('Укажите обе стороны или ни одной'),
  });
