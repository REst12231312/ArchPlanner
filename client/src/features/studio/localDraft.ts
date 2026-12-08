import { z } from 'zod';
import type { StudioValue } from './design';

/** Локальный черновик — временная страховка в этом браузере, а не серверная копия (ТЗ, раздел 9). */
const schema = z.object({
  version: z.number(),
  value: z.object({
    name: z.string(),
    design: z.object({
      schemaVersion: z.literal(1),
      units: z.literal('m'),
      room: z.object({ length: z.number(), width: z.number(), height: z.number() }),
      floor: z
        .object({
          productId: z.string(),
          textureScale: z.tuple([z.number(), z.number()]),
          rotationDeg: z.number(),
        })
        .nullable(),
      walls: z.object({ color: z.string() }),
      variants: z.array(z.string()).default([]),
    }),
  }),
});

export type Draft = { version: number; value: StudioValue };

export const draftKey = (userId: string, roomId: string) => `ap:draft:${userId}:${roomId}`;

// Хранилище может быть недоступно или переполнено: редактор обязан работать и без черновика.
export const readDraft = (key: string): Draft | null => {
  try {
    const parsed = schema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const writeDraft = (key: string, draft: Draft | null) => {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {
    // Черновик — только страховка.
  }
};
