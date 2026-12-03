import { Euler, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildWalls, textureRepeat } from './geometry';

const room = { length: 5, width: 4, height: 2.7 };

describe('геометрия комнаты', () => {
  it('строит четыре стены, стоящие на полу', () => {
    const walls = buildWalls(room);
    expect(walls).toHaveLength(4);
    for (const wall of walls) expect(wall.position[1] - wall.size[1] / 2).toBeCloseTo(0);
  });

  it('нормали всех стен направлены внутрь', () => {
    for (const wall of buildWalls(room)) {
      const normal = new Vector3(0, 0, 1).applyEuler(new Euler(0, wall.rotationY, 0));
      const toCenter = new Vector3(-wall.position[0], 0, -wall.position[2]).normalize();
      expect(normal.dot(toCenter)).toBeCloseTo(1);
    }
  });

  it('масштабирует текстуру по физическому размеру', () => {
    expect(textureRepeat(room, { widthM: 1.25, heightM: 1 })).toEqual([4, 4]);
  });
});
