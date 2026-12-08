import { z } from 'zod';
import { nameSchema, paginationSchema } from '../../shared/validation.js';

export const PROJECT_STATUSES = ['draft', 'estimated', 'proposal_sent', 'won', 'lost'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Диапазоны предварительные (ТЗ 3.4); те же значения показывает интерфейс. */
export const ROOM_LIMITS = {
  length: { min: 0.5, max: 50 },
  width: { min: 0.5, max: 50 },
  height: { min: 1.5, max: 8 },
} as const;

export const dimension = ({ min, max }: { min: number; max: number }) =>
  z
    .number()
    .min(min, `Минимум ${min} м`)
    .max(max, `Максимум ${max} м`)
    .multipleOf(0.001, 'Точность — до миллиметра');

const version = z.number().int().positive();

export const createProjectSchema = z.strictObject({
  customerId: z.uuid(),
  name: nameSchema,
  ownerUserId: z.uuid().optional(),
});

const projectChanges = z.strictObject({
  version,
  name: nameSchema.optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  ownerUserId: z.uuid().optional(),
  archived: z.boolean().optional(),
});

export const updateProjectSchema = projectChanges.refine(
  (v) => Object.keys(v).length > 1,
  'Нечего изменять',
);

export const projectQuerySchema = paginationSchema.extend({
  query: z.string().trim().max(100).default(''),
  /** open — всё, кроме успешных и проигранных. */
  status: z.enum([...PROJECT_STATUSES, 'open', 'all']).default('all'),
  archived: z.enum(['false', 'true']).default('false'),
  customerId: z.uuid().optional(),
  sort: z.enum(['updated', 'created', 'name']).default('updated'),
});

const roomFields = {
  name: nameSchema,
  lengthM: dimension(ROOM_LIMITS.length),
  widthM: dimension(ROOM_LIMITS.width),
  heightM: dimension(ROOM_LIMITS.height),
};

export const createRoomSchema = z.strictObject(roomFields);

export const updateRoomSchema = z
  .strictObject({ ...roomFields, version })
  .partial()
  .required({ version: true })
  .refine((v) => Object.keys(v).length > 1, 'Нечего изменять');
