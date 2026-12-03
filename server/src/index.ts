import { createApp } from './app.js';
import { createDb } from './shared/db.js';
import { loadEnv } from './shared/env.js';

const env = loadEnv();

createApp({ db: createDb(env.DATABASE_URL), env }).listen(env.PORT, () => {
  console.log(`API: http://localhost:${env.PORT}/api/v1`);
});
