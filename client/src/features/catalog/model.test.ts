import { describe, expect, it } from 'vitest';
import { productFormSchema } from './model';

const form = {
  name: 'Дуб Алтай',
  brand: '',
  sku: '',
  category: 'laminate',
  description: '',
  saleUnit: 'pack',
  priceMinor: '5500',
  packAreaM2: '2,4',
  defaultWastePercent: '10',
  textureWidthM: '',
  textureHeightM: '',
  availability: 'in_stock',
  thicknessMm: '',
  wearClass: '',
};

describe('форма товара', () => {
  it('переводит ввод в формат API', () => {
    expect(productFormSchema.parse(form)).toMatchObject({
      priceMinor: 550_000,
      packAreaM2: 2.4,
      defaultWastePercent: 10,
      textureWidthM: null,
    });
  });

  it.each([
    { packAreaM2: '' },
    { packAreaM2: '0' },
    { priceMinor: '0' },
    { defaultWastePercent: '' },
    { textureWidthM: '1' },
  ])('отклоняет %o', (patch) => {
    expect(productFormSchema.safeParse({ ...form, ...patch }).success).toBe(false);
  });

  it('для продажи за м² площадь упаковки необязательна', () => {
    expect(productFormSchema.safeParse({ ...form, saleUnit: 'm2', packAreaM2: '' }).success).toBe(
      true,
    );
  });
});
