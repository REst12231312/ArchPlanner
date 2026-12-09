import { describe, expect, it } from 'vitest';
import { quoteAmounts } from '../src/modules/quotes/amounts.js';

const delivery = { label: 'Доставка', amountMinor: 500_000 };

describe('итоги предложения', () => {
  it('без скидки и доплат итог равен материалам', () => {
    expect(quoteAmounts(13_200_000n, 0, []).totalMinor).toBe(13_200_000n);
  });

  it('скидка не распространяется на доплаты', () => {
    expect(quoteAmounts(13_200_000n, 10, [delivery])).toEqual({
      subtotalMinor: 13_200_000n,
      discountMinor: 1_320_000n,
      extrasMinor: 500_000n,
      totalMinor: 12_380_000n,
    });
  });

  it.each([
    [1n, 50, 1n], // 0,5 тиына → вверх
    [1n, 49, 0n],
    [999n, 7.55, 75n], // 75,42
    [100n, 0.01, 0n],
  ])('скидка с %s тиын по ставке %s %% = %s', (subtotal, percent, discount) => {
    expect(quoteAmounts(subtotal, percent, []).discountMinor).toBe(discount);
  });
});
