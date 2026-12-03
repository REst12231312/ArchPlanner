import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { FloorMaterial } from './materials';

const SIZE = { width: 512, height: 384 };
const PLANKS = 5;

/** Детерминированный псевдослучайный генератор: рисунок не меняется между рендерами. */
const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export const createFloorTexture = ({ base: [h, s, l] }: FloorMaterial): CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE.width;
  canvas.height = SIZE.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D недоступен');

  const rnd = random(42);
  const plank = SIZE.height / PLANKS;

  for (let row = 0; row < PLANKS; row++) {
    const y = row * plank;
    ctx.fillStyle = `hsl(${h} ${s}% ${l + (rnd() - 0.5) * 10}%)`;
    ctx.fillRect(0, y, SIZE.width, plank);

    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `hsl(${h} ${s}% ${l - 14}% / ${0.08 + rnd() * 0.18})`;
      ctx.fillRect(rnd() * SIZE.width, y + rnd() * plank, 30 + rnd() * 160, 1);
    }

    ctx.fillStyle = `hsl(${h} ${s}% ${l - 24}%)`;
    ctx.fillRect(0, y, SIZE.width, 1.5);
    ctx.fillRect(rnd() * SIZE.width, y, 1.5, plank);
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
