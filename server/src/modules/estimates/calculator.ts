/**
 * Калькулятор покрытия (ТЗ 3.5). Вся арифметика — целочисленная (BigInt) с фиксированной точкой,
 * без float. Временные правила до подтверждения магазином (ADR-012): без НДС, скидок, доставки,
 * монтажа и подрезки.
 */
export const RULES_VERSION = 1;

export const CALC_LIMITS = {
  roomSideM: 50,
  wastePercent: 50,
  packAreaM2: 1000,
  priceMinor: 1_000_000_000_000n,
} as const;

export class CalculationError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

export interface CalculationInput {
  lengthM: string;
  widthM: string;
  wastePercent: string;
  saleUnit: 'pack' | 'm2';
  packAreaM2: string | null;
  priceMinor: bigint;
}

const LENGTH = 3; // миллиметры
const PERCENT = 2;
const PACK = 3;
const AREA = LENGTH * 2;
const AREA_WITH_WASTE = AREA + PERCENT + 2; // ещё 2 знака — это деление на 100 %

const pow = (n: number) => 10n ** BigInt(n);

/** Десятичная строка → целое с `scale` знаками. Лишняя точность — ошибка, а не тихое округление. */
const toScaled = (raw: string, scale: number, field: string): bigint => {
  const match = /^(\d{1,12})(?:\.(\d+))?$/.exec(raw);
  const fraction = (match?.[2] ?? '').replace(/0+$/, '');
  if (!match || fraction.length > scale) throw new CalculationError(field, 'Недопустимое число');
  return BigInt(match[1] as string) * pow(scale) + BigInt(fraction.padEnd(scale, '0') || '0');
};

export const toDecimal = (value: bigint, scale: number): string => {
  const digits = value.toString().padStart(scale + 1, '0');
  const fraction = digits.slice(digits.length - scale).replace(/0+$/, '');
  const whole = digits.slice(0, digits.length - scale);
  return fraction ? `${whole}.${fraction}` : whole;
};

const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;
const roundHalfUp = (a: bigint, b: bigint) => (a * 2n + b) / (b * 2n);

const positive = (value: bigint, max: bigint, field: string) => {
  if (value <= 0n || value > max)
    throw new CalculationError(field, 'Значение вне допустимых границ');
  return value;
};

export const calculate = (input: CalculationInput) => {
  const side = (raw: string, field: string) =>
    positive(toScaled(raw, LENGTH, field), BigInt(CALC_LIMITS.roomSideM) * pow(LENGTH), field);

  const area = side(input.lengthM, 'lengthM') * side(input.widthM, 'widthM');

  const waste = toScaled(input.wastePercent, PERCENT, 'wastePercent');
  if (waste > BigInt(CALC_LIMITS.wastePercent) * pow(PERCENT)) {
    throw new CalculationError('wastePercent', 'Запас больше допустимого');
  }
  const areaWithWaste = area * (100n * pow(PERCENT) + waste);

  const price = positive(input.priceMinor, CALC_LIMITS.priceMinor, 'priceMinor');

  let packCount: number | null = null;
  let coverage: string | null = null;
  let quantity: string;
  let total: bigint;

  if (input.saleUnit === 'pack') {
    if (input.packAreaM2 === null) {
      throw new CalculationError('packAreaM2', 'Не задана площадь упаковки');
    }
    const pack = positive(
      toScaled(input.packAreaM2, PACK, 'packAreaM2'),
      BigInt(CALC_LIMITS.packAreaM2) * pow(PACK),
      'packAreaM2',
    );
    // Точное попадание в границу упаковки лишнюю не добавляет, любое превышение — добавляет.
    const packs = ceilDiv(areaWithWaste, pack * pow(AREA_WITH_WASTE - PACK));
    packCount = Number(packs);
    coverage = toDecimal(packs * pack, PACK);
    quantity = packs.toString();
    total = packs * price;
  } else {
    quantity = toDecimal(areaWithWaste, AREA_WITH_WASTE);
    // Единственное округление: на сумме строки, половина тиына вверх.
    total = roundHalfUp(areaWithWaste * price, pow(AREA_WITH_WASTE));
  }

  if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new CalculationError('total', 'Сумма слишком велика');
  }

  return {
    areaM2: toDecimal(area, AREA),
    areaWithWasteM2: toDecimal(areaWithWaste, AREA_WITH_WASTE),
    wastePercent: toDecimal(waste, PERCENT),
    packCount,
    coverageM2: coverage,
    quantity,
    priceMinor: price,
    totalMinor: total,
  };
};
