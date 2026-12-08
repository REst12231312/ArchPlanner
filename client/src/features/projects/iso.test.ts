import { describe, expect, it } from 'vitest';
import { project, roomShape } from './iso';

describe('превью комнаты', () => {
  it('начало координат — дальний угол; оси расходятся вниз', () => {
    expect(project(0, 0, 0)).toEqual([0, 0]);
    expect(project(1, 0, 0)[0]).toBeGreaterThan(0);
    expect(project(0, 0, 1)[0]).toBeLessThan(0);
    expect(project(0, 1, 0)[1]).toBe(-1);
  });

  it('все вершины помещаются в viewBox, в том числе у высокой узкой комнаты', () => {
    const shape = roomShape(2, 8, 8);
    const [x, y, width, height] = shape.viewBox.split(' ').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    const all = `${shape.floor} ${shape.left} ${shape.back}`
      .split(' ')
      .map((p) => p.split(',').map(Number));
    for (const [px, py] of all) {
      expect(px).toBeGreaterThanOrEqual(x);
      expect(px).toBeLessThanOrEqual(x + width);
      expect(py).toBeGreaterThanOrEqual(y);
      expect(py).toBeLessThanOrEqual(y + height);
    }
  });
});
