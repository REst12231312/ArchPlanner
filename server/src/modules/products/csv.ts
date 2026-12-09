/** Разбор CSV (RFC 4180): кавычки, переводы строк внутри ячеек, BOM, разделитель `;`, `,` или табуляция. */
export const parseCsv = (input: string): string[][] => {
  const text = input.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const count = (char: string) => firstLine.split(char).length - 1;
  const delimiter =
    count(';') >= count(',') && count(';') >= count('\t')
      ? ';'
      : count('\t') > count(',')
        ? '\t'
        : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (row.some((value) => value.trim() !== '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === '') {
      quoted = true;
    } else if (char === delimiter) {
      endCell();
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error('UNCLOSED_QUOTE');
  if (cell !== '' || row.length > 0) endRow();
  return rows;
};

export const COLUMNS = [
  'name',
  'brand',
  'sku',
  'category',
  'saleUnit',
  'price',
  'packAreaM2',
  'waste',
  'thicknessMm',
  'wearClass',
  'availability',
  'description',
] as const;
export type Column = (typeof COLUMNS)[number];

/** Заголовки приводятся к буквам и цифрам: «Площадь упаковки, м²» и «площадь_упаковки» совпадут. */
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[²]/g, '2')
    .replace(/[^\p{L}\p{N}]/gu, '');

const HEADERS: [Column, RegExp][] = [
  ['name', /^(название|наименование|товар|name)/],
  ['brand', /^(производитель|бренд|brand)/],
  ['sku', /^(артикул|sku)/],
  ['category', /^(категория|тип|category)/],
  ['saleUnit', /^(единица|ед|unit|saleunit)/],
  ['price', /^(цена|price)/],
  ['packAreaM2', /^(площадьупаковки|площадьв?упаковке|мвупаковке|packarea)/],
  ['waste', /^(запас|отход|waste)/],
  ['thicknessMm', /^(толщина|thickness)/],
  ['wearClass', /^(класс|износостойкость|wear)/],
  ['availability', /^(наличие|availability)/],
  ['description', /^(описание|description)/],
];

export const mapHeader = (header: string): Column | null => {
  const key = normalize(header);
  return HEADERS.find(([, pattern]) => pattern.test(key))?.[0] ?? null;
};

const CATEGORY: Record<string, string> = {
  ламинат: 'laminate',
  laminate: 'laminate',
  винил: 'vinyl',
  виниловоепокрытие: 'vinyl',
  кварцвинил: 'vinyl',
  кварцвиниловаяплитка: 'vinyl',
  spc: 'vinyl',
  lvt: 'vinyl',
  vinyl: 'vinyl',
  паркет: 'parquet',
  паркетнаядоска: 'parquet',
  parquet: 'parquet',
  линолеум: 'linoleum',
  linoleum: 'linoleum',
  другое: 'other',
  other: 'other',
};

const UNIT: Record<string, 'pack' | 'm2'> = {
  упаковка: 'pack',
  уп: 'pack',
  pack: 'pack',
  м2: 'm2',
  квм: 'm2',
  кв: 'm2',
  m2: 'm2',
};

const AVAILABILITY: Record<string, 'in_stock' | 'on_order'> = {
  вналичии: 'in_stock',
  есть: 'in_stock',
  да: 'in_stock',
  instock: 'in_stock',
  подзаказ: 'on_order',
  заказ: 'on_order',
  нет: 'on_order',
  onorder: 'on_order',
};

export const lookup = {
  category: (value: string) => CATEGORY[normalize(value)],
  saleUnit: (value: string) => UNIT[normalize(value)],
  availability: (value: string) => AVAILABILITY[normalize(value)],
};

/** Число из ячейки: пробелы, неразрывные пробелы, «₸» и запятая как десятичный разделитель. */
export const parseNumber = (value: string): number | null => {
  const cleaned = value.replace(/[\s\u00A0₸тгТГ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
};

/** Образец файла для скачивания: открывается в Excel (UTF-8 с BOM, разделитель `;`). */
export const TEMPLATE_CSV =
  '\uFEFFНазвание;Производитель;Артикул;Категория;Единица;Цена;Площадь упаковки;Запас;Толщина;Класс;Наличие;Описание\r\n' +
  'Дуб натуральный;Бренд;DUB-001;Ламинат;Упаковка;13200;2,4;10;8;33;В наличии;\r\n' +
  'Паркет дуб;;PRK-001;Паркет;м2;24500;;12;14;;Под заказ;Масло-воск\r\n';
