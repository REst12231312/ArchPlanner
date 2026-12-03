import { describe, expect, it } from 'vitest';
import { parseDimension, roomSchema } from './room';

const valid = { length: 5, width: 4, height: 2.7 };

describe('размеры комнаты', () => {
  it('принимает эталонную комнату 5×4×2,7', () => {
    expect(roomSchema.safeParse(valid).success).toBe(true);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 1000])('отклоняет длину %s', (length) => {
    expect(roomSchema.safeParse({ ...valid, length }).success).toBe(false);
  });

  it('понимает десятичную запятую', () => {
    expect(parseDimension(' 2,7 ')).toBe(2.7);
  });

  it.each(['', 'abc', '5м'])('не считает "%s" числом', (raw) => {
    expect(parseDimension(raw)).toBeNaN();
  });
});
