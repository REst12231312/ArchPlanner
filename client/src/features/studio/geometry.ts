import type { RoomSize } from '../../shared/room';

/**
 * Координаты (ТЗ 3.4): 1 unit = 1 м, Y — вертикаль, пол на Y=0, центр комнаты в начале координат.
 * Длина идёт по оси X, ширина — по оси Z.
 */
export interface Wall {
  id: 'north' | 'south' | 'west' | 'east';
  size: [width: number, height: number];
  position: [x: number, y: number, z: number];
  rotationY: number;
}

/** Плоскости стен смотрят внутрь комнаты: ближняя к камере стена не загораживает обзор. */
export const buildWalls = ({ length, width, height }: RoomSize): Wall[] => [
  { id: 'north', size: [length, height], position: [0, height / 2, -width / 2], rotationY: 0 },
  { id: 'south', size: [length, height], position: [0, height / 2, width / 2], rotationY: Math.PI },
  {
    id: 'west',
    size: [width, height],
    position: [-length / 2, height / 2, 0],
    rotationY: Math.PI / 2,
  },
  {
    id: 'east',
    size: [width, height],
    position: [length / 2, height / 2, 0],
    rotationY: -Math.PI / 2,
  },
];

/** Если у товара нет физического размера текстуры, считаем фрагмент такой ширины. */
export const FALLBACK_TILE_WIDTH_M = 1.2;

export const tileSize = (
  meta: { textureWidthM: number | null; textureHeightM: number | null },
  image: { width: number; height: number },
) =>
  meta.textureWidthM && meta.textureHeightM
    ? { widthM: meta.textureWidthM, heightM: meta.textureHeightM, exact: true }
    : {
        widthM: FALLBACK_TILE_WIDTH_M,
        heightM: (FALLBACK_TILE_WIDTH_M * image.height) / image.width,
        exact: false,
      };

/**
 * UV пола задаются в метрах, поэтому поворот не искажает рисунок в непрямоквадратной комнате,
 * а repeat переводит метры в количество фрагментов.
 */
export const textureTransform = (
  tile: { widthM: number; heightM: number },
  scale: [number, number],
  rotationDeg: number,
) => ({
  repeat: [1 / (tile.widthM * scale[0]), 1 / (tile.heightM * scale[1])] as [number, number],
  rotation: (rotationDeg * Math.PI) / 180,
});
