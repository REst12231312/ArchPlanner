import { createApp } from './app.js';
import { createS3Storage } from './modules/files/s3-storage.js';
import { createLocalStorage, type Storage } from './modules/files/storage.js';
import { createDb } from './shared/db.js';
import { loadEnv, type Env } from './shared/env.js';
import { errorFields, log } from './shared/log.js';

const createStorage = (env: Env): Storage =>
  env.STORAGE_DRIVER === 's3'
    ? createS3Storage({
        // Наличие значений гарантирует проверка окружения.
        bucket: env.S3_BUCKET!,
        region: env.S3_REGION!,
        accessKeyId: env.S3_ACCESS_KEY_ID!,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
        endpoint: env.S3_ENDPOINT,
        forcePathStyle: env.S3_FORCE_PATH_STYLE,
      })
    : createLocalStorage(env.UPLOAD_DIR);

const env = loadEnv();
const db = createDb(env.DATABASE_URL);

const server = createApp({ db, env, storage: createStorage(env) }).listen(env.PORT, () => {
  log('info', 'started', { port: env.PORT, storage: env.STORAGE_DRIVER });
});

/** Дожидаемся текущих запросов: деплой не должен обрывать сохранение. */
const shutdown = (signal: string) => {
  log('info', 'stopping', { signal });
  server.close(() => {
    void db.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (error) => {
  log('error', 'unhandled_rejection', errorFields(error));
});
