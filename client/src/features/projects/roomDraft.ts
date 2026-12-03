import { parseDimension, roomSchema } from '../../shared/room';
import type { Room } from './model';

export interface RoomDraft {
  name: string;
  length: string;
  width: string;
  height: string;
}

const text = (value: number) => String(value).replace('.', ',');

export const toDraft = (room: Room | null): RoomDraft =>
  room
    ? {
        name: room.name,
        length: text(room.lengthM),
        width: text(room.widthM),
        height: text(room.heightM),
      }
    : { name: 'Комната', length: '', width: '', height: '' };

/** Сравнивает по значениям: «5,0» и «5» — не изменение. */
export const isDirty = (draft: RoomDraft, saved: Room | null): boolean => {
  const base = toDraft(saved);
  return (
    draft.name.trim() !== base.name ||
    (['length', 'width', 'height'] as const).some((key) => {
      const a = parseDimension(draft[key]);
      const b = parseDimension(base[key]);
      return Number.isNaN(a) || Number.isNaN(b) ? draft[key] !== base[key] : a !== b;
    })
  );
};

export const checkDraft = (draft: RoomDraft) => {
  const size = roomSchema.safeParse({
    length: parseDimension(draft.length),
    width: parseDimension(draft.width),
    height: parseDimension(draft.height),
  });
  const errors: Record<string, string> = Object.fromEntries(
    size.success ? [] : size.error.issues.map((i) => [String(i.path[0]), i.message]),
  );
  const name = draft.name.trim();
  if (name.length < 2) errors.name = 'Минимум 2 символа';
  if (!size.success || errors.name) return { ok: false as const, errors };
  const { length, width, height } = size.data;
  return { ok: true as const, body: { name, lengthM: length, widthM: width, heightM: height } };
};
