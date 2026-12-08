import type { RoomSize } from '../../shared/room';

export type ViewId = 'angle' | 'top' | 'inside' | 'corner';

export interface CameraView {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const EYE_HEIGHT = 1.6;
const OUTSIDE_FOV = 42;

/** Расстояние, с которого комната целиком помещается и в узком окне. */
const fitDistance = ({ length, width, height }: RoomSize, aspect: number) => {
  const radius = Math.hypot(length, width, height) / 2;
  const half = (OUTSIDE_FOV / 2) * (Math.PI / 180);
  const narrowest = Math.min(half, Math.atan(Math.tan(half) * Math.max(aspect, 0.2)));
  return (1.05 * radius) / Math.sin(narrowest);
};

export const cameraFor = (view: ViewId, room: RoomSize, aspect: number): CameraView => {
  const { length, width, height } = room;
  const eye = Math.min(EYE_HEIGHT, height - 0.2);

  if (view === 'inside') {
    return {
      position: [0, eye, width / 2 - 0.15],
      target: [0, eye * 0.35, -width / 4],
      fov: 72,
    };
  }
  if (view === 'corner') {
    return {
      position: [-length / 2 + 0.15, eye, width / 2 - 0.15],
      target: [length / 5, eye * 0.25, -width / 5],
      fov: 72,
    };
  }

  const distance = fitDistance(room, aspect);
  if (view === 'top') {
    // Лёгкий наклон по Z: строго вертикальный взгляд ломает вращение камеры.
    return { position: [0, distance, distance * 0.001], target: [0, 0, 0], fov: OUTSIDE_FOV };
  }
  const [x, y, z] = [0.5, 0.62, 0.72];
  const norm = Math.hypot(x, y, z);
  const target: CameraView['target'] = [0, height / 4, 0];
  return {
    position: [(x / norm) * distance, target[1] + (y / norm) * distance, (z / norm) * distance],
    target,
    fov: OUTSIDE_FOV,
  };
};
