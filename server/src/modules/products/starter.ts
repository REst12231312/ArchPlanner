import type { Db } from '../../shared/db.js';
import type { AuthContext } from '../auth/session.js';
import { filesService } from '../files/files.service.js';
import type { Storage } from '../files/storage.js';
import { createProductSchema } from './products.schema.js';
import { productsService } from './products.service.js';
import { plankTexture } from './texture.js';

type Category = 'laminate' | 'vinyl' | 'parquet' | 'linoleum';

interface Starter {
  name: string;
  category: Category;
  /** Ориентировочная цена за м², ₸. */
  perM2: number;
  /** Площадь упаковки, м²; для рулонных и штучных материалов — продажа за м². */
  pack: number | null;
  thicknessMm: number;
  wearClass: string | null;
  waste: number;
  color: string;
}

/**
 * Типовые позиции без брендов: названия обобщённые, цены ориентировочные (порядок цен розничных
 * магазинов Казахстана), толщина, класс и площадь упаковки — типичные для рынка. Магазин
 * подставляет свои цены, артикулы и текстуры.
 */
export const STARTER: Starter[] = [
  {
    name: 'Ламинат 8 мм, 32 класс — Дуб светлый',
    category: 'laminate',
    perM2: 4800,
    pack: 2.131,
    thicknessMm: 8,
    wearClass: '32',
    waste: 10,
    color: '#d4bf9a',
  },
  {
    name: 'Ламинат 8 мм, 32 класс — Дуб натуральный',
    category: 'laminate',
    perM2: 4800,
    pack: 2.131,
    thicknessMm: 8,
    wearClass: '32',
    waste: 10,
    color: '#b8895a',
  },
  {
    name: 'Ламинат 8 мм, 32 класс — Дуб серый',
    category: 'laminate',
    perM2: 4900,
    pack: 2.131,
    thicknessMm: 8,
    wearClass: '32',
    waste: 10,
    color: '#9a8f84',
  },
  {
    name: 'Ламинат 8 мм, 32 класс — Орех',
    category: 'laminate',
    perM2: 4900,
    pack: 2.131,
    thicknessMm: 8,
    wearClass: '32',
    waste: 10,
    color: '#6e4630',
  },
  {
    name: 'Ламинат 10 мм, 33 класс — Дуб классический',
    category: 'laminate',
    perM2: 6500,
    pack: 1.996,
    thicknessMm: 10,
    wearClass: '33',
    waste: 10,
    color: '#c49a64',
  },
  {
    name: 'Ламинат 10 мм, 33 класс — Дуб беленый',
    category: 'laminate',
    perM2: 6500,
    pack: 1.996,
    thicknessMm: 10,
    wearClass: '33',
    waste: 10,
    color: '#dccfb6',
  },
  {
    name: 'Ламинат 10 мм, 33 класс — Ясень светлый',
    category: 'laminate',
    perM2: 6700,
    pack: 1.996,
    thicknessMm: 10,
    wearClass: '33',
    waste: 10,
    color: '#cbb89a',
  },
  {
    name: 'Ламинат 10 мм, 33 класс — Венге',
    category: 'laminate',
    perM2: 6900,
    pack: 1.996,
    thicknessMm: 10,
    wearClass: '33',
    waste: 10,
    color: '#4a3226',
  },
  {
    name: 'Ламинат 12 мм, 34 класс — Дуб тёмный',
    category: 'laminate',
    perM2: 8500,
    pack: 1.996,
    thicknessMm: 12,
    wearClass: '34',
    waste: 10,
    color: '#7a5638',
  },
  {
    name: 'Ламинат 12 мм, 34 класс — Дуб дымчатый',
    category: 'laminate',
    perM2: 8800,
    pack: 1.996,
    thicknessMm: 12,
    wearClass: '34',
    waste: 10,
    color: '#8f7a66',
  },
  {
    name: 'Кварцвинил SPC 4 мм — Дуб серый',
    category: 'vinyl',
    perM2: 8500,
    pack: 2.23,
    thicknessMm: 4,
    wearClass: '33',
    waste: 7,
    color: '#a39a90',
  },
  {
    name: 'Кварцвинил SPC 4 мм — Дуб песочный',
    category: 'vinyl',
    perM2: 8500,
    pack: 2.23,
    thicknessMm: 4,
    wearClass: '33',
    waste: 7,
    color: '#c2a77d',
  },
  {
    name: 'Кварцвинил SPC 4 мм — Дуб тёмный',
    category: 'vinyl',
    perM2: 8800,
    pack: 2.23,
    thicknessMm: 4,
    wearClass: '33',
    waste: 7,
    color: '#6b5240',
  },
  {
    name: 'Кварцвинил SPC 4 мм — Камень серый',
    category: 'vinyl',
    perM2: 9200,
    pack: 2.23,
    thicknessMm: 4,
    wearClass: '33',
    waste: 7,
    color: '#9a9a96',
  },
  {
    name: 'Паркетная доска 14 мм — Дуб натуральный',
    category: 'parquet',
    perM2: 18500,
    pack: null,
    thicknessMm: 14,
    wearClass: null,
    waste: 12,
    color: '#a2743f',
  },
  {
    name: 'Паркетная доска 14 мм — Дуб беленый',
    category: 'parquet',
    perM2: 19500,
    pack: null,
    thicknessMm: 14,
    wearClass: null,
    waste: 12,
    color: '#d6c3a5',
  },
  {
    name: 'Паркетная доска 14 мм — Ясень',
    category: 'parquet',
    perM2: 17500,
    pack: null,
    thicknessMm: 14,
    wearClass: null,
    waste: 12,
    color: '#c9a271',
  },
  {
    name: 'Линолеум бытовой — Светлое дерево',
    category: 'linoleum',
    perM2: 3500,
    pack: null,
    thicknessMm: 2.5,
    wearClass: '23',
    waste: 5,
    color: '#c5b79f',
  },
  {
    name: 'Линолеум бытовой — Серый камень',
    category: 'linoleum',
    perM2: 3500,
    pack: null,
    thicknessMm: 2.5,
    wearClass: '23',
    waste: 5,
    color: '#a8a7a2',
  },
];

const NOTE =
  'Пример из стартового каталога: цена ориентировочная, замените её ценой вашего магазина.';

/** Добавляет типовые позиции с простыми текстурами; уже добавленные (по артикулу) пропускает. */
export const addStarterCatalog = async (db: Db, storage: Storage, auth: AuthContext) => {
  const products = productsService(db, auth);
  const files = filesService(db, storage, auth);
  const skuOf = (i: number) => `START-${String(i + 1).padStart(3, '0')}`;
  const taken = new Set(
    (
      await db.product.findMany({
        where: { companyId: auth.companyId, sku: { startsWith: 'START-' } },
        select: { sku: true },
      })
    ).map((p) => p.sku),
  );

  let created = 0;
  for (const [i, item] of STARTER.entries()) {
    if (taken.has(skuOf(i))) continue;
    const file = await files.upload(await plankTexture(item.color), 'texture');
    const price = item.pack ? Math.round((item.perM2 * item.pack) / 10) * 10 : item.perM2;
    await products.create(
      createProductSchema.parse({
        name: item.name,
        sku: skuOf(i),
        category: item.category,
        description: NOTE,
        priceMinor: price * 100,
        saleUnit: item.pack ? 'pack' : 'm2',
        packAreaM2: item.pack,
        defaultWastePercent: item.waste,
        thicknessMm: item.thicknessMm,
        wearClass: item.wearClass,
        textureFileId: file.id,
        textureWidthM: 1.28,
        textureHeightM: 0.96,
      }),
    );
    created++;
  }
  return { created, skipped: STARTER.length - created };
};
