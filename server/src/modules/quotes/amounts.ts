/**
 * Итоги предложения (ADR-020). Целочисленная арифметика в тиынах: скидка применяется только к
 * материалам, доплаты прибавляются после неё.
 */
export const MAX_DISCOUNT_PERCENT = 50;

export interface Extra {
  label: string;
  amountMinor: number;
}

export const quoteAmounts = (
  subtotalMinor: bigint,
  discountPercent: number,
  extras: readonly Extra[],
) => {
  // Проценты с двумя знаками: 7,5 % → 750 сотых долей процента.
  const basisPoints = BigInt(Math.round(discountPercent * 100));
  const discountMinor = (subtotalMinor * basisPoints * 2n + 10_000n) / 20_000n;
  const extrasMinor = extras.reduce((sum, e) => sum + BigInt(e.amountMinor), 0n);
  const totalMinor = subtotalMinor - discountMinor + extrasMinor;
  return { subtotalMinor, discountMinor, extrasMinor, totalMinor };
};
