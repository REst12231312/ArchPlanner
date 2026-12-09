import { describe, expect, it } from 'vitest';
import { parseExtras } from './model';

const row = (key: number, label: string, amount: string) => ({ key, label, amount });

describe('доплаты в форме', () => {
  it('переводит суммы в тиыны и пропускает пустые строки', () => {
    expect(parseExtras([row(1, ' Доставка ', '5 000,50'), row(2, '', '')])).toEqual({
      extras: [{ label: 'Доставка', amountMinor: 500_050 }],
      errors: {},
    });
  });

  it('частично заполненная строка — ошибка, а не молчаливый пропуск', () => {
    const result = parseExtras([row(1, 'Монтаж', ''), row(2, '', '100'), row(3, 'x', '0')]);
    expect(result.extras).toEqual([]);
    expect(result.errors).toEqual({ 1: 'amount', 2: 'label', 3: 'amount' });
  });
});
