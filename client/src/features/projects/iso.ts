/** Изометрическая проекция комнаты для превью на карточке. */
const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;

export const project = (x: number, y: number, z: number): [number, number] => [
  (x - z) * COS,
  (x + z) * SIN - y,
];

const points = (corners: [number, number, number][]) =>
  corners
    .map((c) =>
      project(...c)
        .map((v) => v.toFixed(3))
        .join(','),
    )
    .join(' ');

export const roomShape = (length: number, width: number, height: number) => {
  // Высокие стены в превью укорачиваются, чтобы пол оставался крупным.
  const wall = Math.min(height, Math.max(length, width) * 0.55);
  const minX = -width * COS;
  const maxX = length * COS;
  const minY = -wall;
  const maxY = (length + width) * SIN;
  const pad = Math.max(maxX - minX, maxY - minY) * 0.06;
  return {
    floor: points([
      [0, 0, 0],
      [length, 0, 0],
      [length, 0, width],
      [0, 0, width],
    ]),
    left: points([
      [0, 0, 0],
      [0, 0, width],
      [0, wall, width],
      [0, wall, 0],
    ]),
    back: points([
      [0, 0, 0],
      [length, 0, 0],
      [length, wall, 0],
      [0, wall, 0],
    ]),
    viewBox: [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2]
      .map((v) => v.toFixed(3))
      .join(' '),
    /** Накладывает рисунок, заданный в метрах пола, на изометрическую плоскость. */
    floorMatrix: `matrix(${COS.toFixed(4)} ${SIN} ${(-COS).toFixed(4)} ${SIN} 0 0)`,
  };
};
