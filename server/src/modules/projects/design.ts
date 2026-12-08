import { z } from 'zod';
import { nameSchema } from '../../shared/validation.js';
import { dimension, ROOM_LIMITS } from './projects.schema.js';

export const SCALE_LIMITS = { min: 0.25, max: 4 } as const;
export const DEFAULT_WALL_COLOR = '#f2f0ea';
export const MAX_VARIANTS = 6;

const scale = z.number().min(SCALE_LIMITS.min).max(SCALE_LIMITS.max).multipleOf(0.01);

const walls = z.strictObject({
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Цвет в формате #rrggbb')
    .toLowerCase(),
});

/** Только перечисленные настройки сцены: неизвестные поля отклоняются (ТЗ, раздел 7). */
export const designSchema = z.strictObject({
  schemaVersion: z.literal(1),
  units: z.literal('m'),
  room: z.strictObject({
    length: dimension(ROOM_LIMITS.length),
    width: dimension(ROOM_LIMITS.width),
    height: dimension(ROOM_LIMITS.height),
  }),
  floor: z
    .strictObject({
      productId: z.uuid(),
      textureScale: z.tuple([scale, scale]),
      rotationDeg: z.number().int().min(0).max(359),
    })
    .nullable(),
  walls,
  /** Покрытия для сравнения с клиентом; на полу и в смете — только floor. */
  variants: z
    .array(z.uuid())
    .max(MAX_VARIANTS)
    .refine((ids) => new Set(ids).size === ids.length, 'Варианты не должны повторяться')
    .default([]),
});

export const saveDesignSchema = z.strictObject({
  version: z.number().int().positive(),
  name: nameSchema.optional(),
  designJson: designSchema,
});

export type Design = z.infer<typeof designSchema>;

/** В Room.designJson лежат только настройки без собственных колонок и таблиц. */
export const storedDesign = (color = DEFAULT_WALL_COLOR, variants: string[] = []) => ({
  schemaVersion: 1,
  units: 'm',
  walls: { color },
  variants,
});

export const variantsOf = (stored: unknown): string[] => {
  const parsed = z.object({ variants: z.array(z.uuid()) }).safeParse(stored);
  return parsed.success ? parsed.data.variants : [];
};

export const wallColorOf = (stored: unknown): string => {
  const parsed = z.object({ walls }).safeParse(stored);
  return parsed.success ? parsed.data.walls.color : DEFAULT_WALL_COLOR;
};
