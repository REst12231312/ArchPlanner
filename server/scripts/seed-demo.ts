import { createLocalStorage } from '../src/modules/files/storage.js';
import { createDb } from '../src/shared/db.js';
import { loadEnv } from '../src/shared/env.js';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from './demo-data.js';

const env = loadEnv();
const host = new URL(env.DATABASE_URL).hostname;

// Демо-аккаунт с известным паролем не должен появиться на настоящем сервере.
if (env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '[::1]'].includes(host)) {
  console.error('Демо-данные создаются только в локальной базе.');
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);
const created = await seedDemo(db, createLocalStorage(env.UPLOAD_DIR));
await db.$disconnect();

console.log(created ? 'Демо-магазин создан.' : 'Демо-магазин уже есть.');
console.log(`Вход: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
