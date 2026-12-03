import { describe, expect, it } from 'vitest';
import { moneyInput, parseMoney } from './money';

describe('деньги', () => {
  it.each([
    ['5500', 550_000],
    ['5 500,5', 550_050],
    ['0,29', 29],
    ['1234567.89', 123_456_789],
  ])('«%s» → %i тиын', (raw, minor) => {
    expect(parseMoney(raw)).toBe(minor);
  });

  it.each(['', '-1', 'abc', '1,234', '1e5', 'Infinity'])('не принимает «%s»', (raw) => {
    expect(parseMoney(raw)).toBeNaN();
  });

  it('преобразование туда и обратно не меняет сумму', () => {
    for (const minor of [1, 29, 100, 550_050, 99_999_999]) {
      expect(parseMoney(moneyInput(minor))).toBe(minor);
    }
  });
});
