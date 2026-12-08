import { t } from '../i18n';
import { z } from 'zod';

import { ROOM_LIMITS } from './roomLimits';

export { ROOM_LIMITS };

const dimension = ({ min, max }: { min: number; max: number }) =>
  z
    .number({ error: t('Введите число') })
    .min(min, t('Минимум {0} м', min))
    .max(max, t('Максимум {0} м', max))
    .multipleOf(0.001, t('Точность — до миллиметра'));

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
