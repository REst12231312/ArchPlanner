import { describe, expect, it } from 'vitest';
import {
  calculate,
  CalculationError,
  type CalculationInput,
} from '../src/modules/estimates/calculator.js';

/** Эталон ТЗ 3.5: 5×4 м, запас 10 %, упаковка 2,4 м² по цене 5 500 ₸/м² (13 200 ₸ за упаковку). */
const base: CalculationInput = {
  lengthM: '5',
  widthM: '4',
  wastePercent: '10',
  saleUnit: 'pack',
  packAreaM2: '2.4',
  priceMinor: 1_320_000n,
};

const calc = (patch: Partial<CalculationInput> = {}) => calculate({ ...base, ...patch });

describe('калькулятор: минимальный набор ТЗ 11.2', () => {
  it('эталонный пример: 20 м² → 22 м² → 10 упаковок → 24 м² → 132 000 ₸', () => {
    expect(calc()).toMatchObject({
      areaM2: '20',
      areaWithWasteM2: '22',
      packCount: 10,
      coverageM2: '24',
      quantity: '10',
      totalMinor: 13_200_000n,
    });
  });

  it.each(['0', '-5', 'NaN', 'Infinity', '1e3', '', '50.001', '1000000'])(
    'отклоняет размер «%s»',
    (lengthM) => {
      expect(() => calc({ lengthM })).toThrow(CalculationError);
    },
  );

  it('дробные размеры считаются точно', () => {
    expect(calc({ lengthM: '3.333', widthM: '2.222', wastePercent: '0' }).areaM2).toBe('7.405926');
    // 0.1 × 3 во float дало бы 0.30000000000000004.
    expect(calc({ lengthM: '0.1', widthM: '3', wastePercent: '0' }).areaM2).toBe('0.3');
  });

  it('запас 0 % и верхняя граница 50 %', () => {
    expect(calc({ wastePercent: '0' }).areaWithWasteM2).toBe('20');
    expect(calc({ wastePercent: '50' }).areaWithWasteM2).toBe('30');
    expect(() => calc({ wastePercent: '50.01' })).toThrow(CalculationError);
    expect(() => calc({ wastePercent: '-1' })).toThrow(CalculationError);
  });

  it.each(['0', '-2.4', null])('отклоняет площадь упаковки %s', (packAreaM2) => {
    expect(() => calc({ packAreaM2 })).toThrow(CalculationError);
  });

  it('точное попадание в границу не добавляет упаковку', () => {
    // 22 / 2.2 = ровно 10; во float 20 × 1.1 = 22.000000000000004 дало бы 11.
    expect(calc({ packAreaM2: '2.2' }).packCount).toBe(10);
  });

  it('малейшее превышение границы округляется вверх', () => {
    expect(calc({ packAreaM2: '2.199' }).packCount).toBe(11);
    expect(calc({ lengthM: '5.001', packAreaM2: '2.2' }).packCount).toBe(11);
  });

  it('продажа за м² считается по площади с запасом, без упаковок', () => {
    expect(calc({ saleUnit: 'm2', priceMinor: 550_000n })).toMatchObject({
      quantity: '22',
      packCount: null,
      coverageM2: null,
      totalMinor: 12_100_000n,
    });
  });

  it.each([
    [1n, '0.5', 1n], // 0,5 тиына → вверх
    [1n, '0.499', 0n],
    [3n, '0.5', 2n], // 1,5 → 2
  ])('округление суммы: цена %s × %s м²', (priceMinor, lengthM, total) => {
    const result = calc({ saleUnit: 'm2', widthM: '1', wastePercent: '0', lengthM, priceMinor });
    expect(result.totalMinor).toBe(total);
  });

  it.each([0n, -1n, 1_000_000_000_001n])('отклоняет цену %s', (priceMinor) => {
    expect(() => calc({ priceMinor })).toThrow(CalculationError);
  });

  it('отклоняет сумму, которую нельзя точно передать числом', () => {
    expect(() =>
      calc({ lengthM: '50', widthM: '50', packAreaM2: '0.001', priceMinor: 1_000_000_000_000n }),
    ).toThrow(CalculationError);
  });

  it('лишняя точность не округляется молча', () => {
    expect(() => calc({ lengthM: '5.0001' })).toThrow(CalculationError);
    expect(calc({ lengthM: '5.000' }).areaM2).toBe('20');
  });
});
