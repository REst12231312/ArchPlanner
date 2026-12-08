import type { Product } from '../catalog/model';
import type { Room } from '../projects/model';
import { checkDraft } from '../projects/roomDraft';

export interface Design {
  schemaVersion: 1;
  units: 'm';
  room: { length: number; width: number; height: number };
  floor: { productId: string; textureScale: [number, number]; rotationDeg: number } | null;
  walls: { color: string };
  variants: string[];
}

export interface StudioRoom extends Room {
  designJson: Design;
  floorProduct: Product | null;
}

/** То, что редактирует и сохраняет Room Studio. */
export interface StudioValue {
  name: string;
  design: Design;
}

/** Всё состояние формы: размеры — строками, как их вводит пользователь. */
export interface StudioForm {
  name: string;
  length: string;
  width: string;
  height: string;
  floor: Design['floor'];
  wallColor: string;
  variants: string[];
}

const text = (value: number) => String(value).replace('.', ',');

export const toValue = (room: StudioRoom): StudioValue => ({
  name: room.name,
  design: room.designJson,
});

export const toForm = ({ name, design }: StudioValue): StudioForm => ({
  name,
  length: text(design.room.length),
  width: text(design.room.width),
  height: text(design.room.height),
  floor: design.floor,
  wallColor: design.walls.color,
  variants: design.variants,
});

/** Некорректный ввод не превращается в значение и на сервер не отправляется. */
export const fromForm = (form: StudioForm) => {
  const checked = checkDraft(form);
  if (!checked.ok) return { ok: false as const, errors: checked.errors };
  const { name, lengthM, widthM, heightM } = checked.body;
  const value: StudioValue = {
    name,
    design: {
      schemaVersion: 1,
      units: 'm',
      room: { length: lengthM, width: widthM, height: heightM },
      floor: form.floor,
      walls: { color: form.wallColor },
      variants: form.variants,
    },
  };
  return { ok: true as const, value };
};

const canonical = ({ name, design }: StudioValue) => {
  const { room, floor, walls, variants } = design;
  return JSON.stringify([
    name,
    room.length,
    room.width,
    room.height,
    floor && [floor.productId, ...floor.textureScale, floor.rotationDeg],
    walls.color,
    variants,
  ]);
};

export const sameValue = (a: StudioValue, b: StudioValue) => canonical(a) === canonical(b);
