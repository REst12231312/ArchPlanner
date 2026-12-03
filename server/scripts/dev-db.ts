import { fileURLToPath } from 'node:url';
import { startEmbeddedDb } from './embedded-db.js';

const db = await startEmbeddedDb({
  dir: fileURLToPath(new URL('../../.pgdata', import.meta.url)),
  port: 54329,
  password: 'local_dev_only',
  database: 'archplanner',
  persistent: true,
});
console.log(`Dev-БД запущена на localhost:54329. Остановить: Ctrl+C`);

const shutdown = async () => {
  await db.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
setInterval(() => {}, 1 << 30);
