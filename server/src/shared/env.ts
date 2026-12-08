import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const optional = z
  .string()
  .optional()
  .transform((v) => v || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
    DATABASE_URL: z.string().min(1, 'Не задан DATABASE_URL (см. .env.example)'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    /** Папка собранного интерфейса: если задана, API отдаёт и его. */
    CLIENT_DIST: optional,
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    UPLOAD_DIR: z
      .string()
      .min(1)
      .default(fileURLToPath(new URL('../../../uploads', import.meta.url))),
    S3_BUCKET: optional,
    S3_REGION: optional,
    S3_ACCESS_KEY_ID: optional,
    S3_SECRET_ACCESS_KEY: optional,
    S3_ENDPOINT: optional,
    S3_FORCE_PATH_STYLE: z
      .enum(['0', '1', ''])
      .default('0')
      .transform((v) => v === '1'),
  })
  .superRefine((env, context) => {
    const fail = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message });

    if (env.STORAGE_DRIVER === 's3') {
      for (const key of [
        'S3_BUCKET',
        'S3_REGION',
        'S3_ACCESS_KEY_ID',
        'S3_SECRET_ACCESS_KEY',
      ] as const) {
        if (!env[key]) fail(key, `Для STORAGE_DRIVER=s3 нужна переменная ${key}`);
      }
    }
    if (env.NODE_ENV !== 'production') return;
    // ТЗ, раздел 6: локальный диск — только для разработки; раздел 10: только HTTPS.
    if (env.STORAGE_DRIVER !== 's3') {
      fail('STORAGE_DRIVER', 'В production нужен STORAGE_DRIVER=s3');
    }
    if (!env.CLIENT_ORIGIN.startsWith('https://')) {
      fail('CLIENT_ORIGIN', 'В production CLIENT_ORIGIN должен начинаться с https://');
    }
  });

export type Env = z.infer<typeof envSchema>;

export const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => envSchema.parse(source);
