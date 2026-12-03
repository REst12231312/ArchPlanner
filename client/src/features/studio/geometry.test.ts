import { Euler, Texture, Vector2, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildWalls, textureTransform, tileSize } from './geometry';

const room = { length: 5, width: 4, height: 2.7 };

const uvOf = (point: [number, number], rotationDeg: number) => {
  const texture = new Texture();
  const { repeat, rotation } = textureTransform(
    { widthM: 1.25, heightM: 0.5 },
    [1, 1],
    rotationDeg,
  );
  texture.repeat.set(...repeat);
  texture.rotation = rotation;
  texture.updateMatrix();
  return new Vector2(...point).applyMatrix3(texture.matrix);
};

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
});

describe('текстура пола', () => {
  it('использует физический размер товара, иначе пропорции картинки', () => {
    const image = { width: 800, height: 400 };
    expect(tileSize({ textureWidthM: 2, textureHeightM: 1 }, image).exact).toBe(true);
    expect(tileSize({ textureWidthM: null, textureHeightM: null }, image)).toEqual({
      widthM: 1.2,
      heightM: 0.6,
      exact: false,
    });
  });

  it('без поворота фрагмент занимает свой размер в метрах', () => {
    const uv = uvOf([2.5, 1], 0);
    expect([uv.x, uv.y]).toEqual([2, 2]);
  });

  it('при повороте на 90° фрагмент не растягивается', () => {
    const uv = uvOf([0.5, 1.25], 90);
    expect(Math.abs(uv.x)).toBeCloseTo(1);
    expect(Math.abs(uv.y)).toBeCloseTo(1);
  });
});
