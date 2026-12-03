import { createApp } from './app.js';
import { createLocalStorage } from './modules/files/storage.js';
import { createDb } from './shared/db.js';
import { loadEnv } from './shared/env.js';

const env = loadEnv();

// ТЗ, раздел 6: локальный диск допустим только для разработки.
if (env.NODE_ENV === 'production') {
  throw new Error(
    'Для production нужно S3-совместимое хранилище: оно ещё не реализовано (ADR-005)',
  );
}

const storage = createLocalStorage(env.UPLOAD_DIR);

createApp({ db: createDb(env.DATABASE_URL), env, storage }).listen(env.PORT, () => {
  console.log(`API: http://localhost:${env.PORT}/api/v1`);
});
