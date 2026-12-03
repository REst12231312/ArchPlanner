import { z } from 'zod';

/** Диапазоны предварительные (ТЗ 3.4): подтвердить UX/техническими тестами. */
export const ROOM_LIMITS = {
  length: { min: 0.5, max: 50 },
  width: { min: 0.5, max: 50 },
  height: { min: 1.5, max: 8 },
} as const;

const dimension = ({ min, max }: { min: number; max: number }) =>
  z
    .number({ error: 'Введите число' })
    .min(min, `Минимум ${min} м`)
    .max(max, `Максимум ${max} м`)
    .multipleOf(0.001, 'Точность — до миллиметра');

export const roomSchema = z.object({
  length: dimension(ROOM_LIMITS.length),
  width: dimension(ROOM_LIMITS.width),
  height: dimension(ROOM_LIMITS.height),
});

export type RoomSize = z.infer<typeof roomSchema>;
export type RoomField = keyof RoomSize;

/** Принимает ввод пользователя, в том числе с десятичной запятой. */
export const parseDimension = (raw: string): number => {
  const text = raw.trim().replace(',', '.');
  return text === '' ? Number.NaN : Number(text);
};
