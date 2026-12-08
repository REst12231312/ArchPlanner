import { describe, expect, it } from 'vitest';
import { fromForm, sameValue, toForm, type StudioValue } from './design';

const value: StudioValue = {
  name: 'Зал',
  design: {
    schemaVersion: 1,
    units: 'm',
    room: { length: 5, width: 4, height: 2.7 },
    floor: { productId: 'p', textureScale: [1, 1], rotationDeg: 0 },
    walls: { color: '#f2f0ea' },
    variants: ['p'],
  },
};

describe('форма Room Studio', () => {
  it('значение → форма → значение без потерь', () => {
    const result = fromForm(toForm(value));
    expect(result.ok && sameValue(result.value, value)).toBe(true);
  });

  it('некорректный размер не даёт значения для сохранения', () => {
    expect(fromForm({ ...toForm(value), length: '' }).ok).toBe(false);
  });

  it('замечает смену материала и поворота', () => {
    const rotated = fromForm({
      ...toForm(value),
      floor: { ...value.design.floor!, rotationDeg: 45 },
    });
    expect(rotated.ok && sameValue(rotated.value, value)).toBe(false);
    const removed = fromForm({ ...toForm(value), floor: null });
    expect(removed.ok && sameValue(removed.value, value)).toBe(false);
  });
});
