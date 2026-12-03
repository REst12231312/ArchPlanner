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

/** Сколько раз повторить текстуру, чтобы её физический размер совпал с метрами сцены. */
export const textureRepeat = (
  room: Pick<RoomSize, 'length' | 'width'>,
  tile: { widthM: number; heightM: number },
): [number, number] => [room.length / tile.widthM, room.width / tile.heightM];
