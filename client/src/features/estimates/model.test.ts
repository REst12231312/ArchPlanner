import { describe, expect, it } from 'vitest';
import { decimal, parseWaste } from './model';

describe('ввод запаса', () => {
  it.each([
    ['0', 0],
    ['10', 10],
    ['7,5', 7.5],
    ['50', 50],
  ])('«%s» → %s', (raw, value) => {
    expect(parseWaste(raw)).toBe(value);
  });

  it.each(['', '-1', '50,01', '1,005', 'abc', '1e1'])('не принимает «%s»', (raw) => {
    expect(parseWaste(raw)).toBeNull();
  });

  it('точная строка сервера не теряет знаки', () => {
    expect(decimal('7.9613704500')).toBe('7,9613704500');
  });
});
