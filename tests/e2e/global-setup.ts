import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEmbeddedDb } from '../../server/scripts/embedded-db';
import { E2E_PORT } from '../../playwright.config';

const root = fileURLToPath(new URL('../..', import.meta.url));

/** Поднимает временную БД и собранный сервер с интерфейсом — как в production, но по HTTP. */
export default async function setup() {
  const entry = join(root, 'server/dist/index.js');
  if (!existsSync(entry)) throw new Error('Сначала соберите проект: npm run build');

  const dir = await mkdtemp(join(tmpdir(), 'archplanner-e2e-'));
  let databaseUrl = process.env.E2E_DATABASE_URL;
  let stopDb = async () => {};
  if (!databaseUrl) {
    const db = await startEmbeddedDb({
      dir: join(dir, 'data'),
      port: 54398,
      password: 'test_only',
      database: 'archplanner_e2e',
      persistent: false,
    });
    databaseUrl = db.url;
    stopDb = () => db.stop();
  }
  execSync('npx prisma migrate deploy', {
    cwd: join(root, 'server'),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });

  const server = spawn(process.execPath, [entry], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(E2E_PORT),
      CLIENT_ORIGIN: `http://localhost:${E2E_PORT}`,
      CLIENT_DIST: join(root, 'client/dist'),
      DATABASE_URL: databaseUrl,
      STORAGE_DRIVER: 'local',
      UPLOAD_DIR: join(dir, 'uploads'),
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const teardown = async () => {
    server.kill();
    await new Promise((resolve) => server.once('exit', resolve));
    await stopDb();
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };

  for (let attempt = 0; attempt < 60; attempt++) {
    const ready = await fetch(`http://localhost:${E2E_PORT}/api/v1/health/ready`)
      .then((r) => r.ok)
      .catch(() => false);
    if (ready) return teardown;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await teardown();
  throw new Error('Сервер для E2E не запустился');
}
