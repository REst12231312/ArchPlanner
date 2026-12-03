import { execSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { startEmbeddedDb } from '../scripts/embedded-db.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });

/**
 * Тесты идут на настоящем PostgreSQL: TEST_DATABASE_URL (так в CI) или временная встроенная БД.
 * Миграции каждый раз применяются через `prisma migrate deploy`.
 */
export default async function setup(project: TestProject) {
  let url = process.env.TEST_DATABASE_URL;
  let cleanup = async () => {};

  if (!url) {
    const dir = await mkdtemp(join(tmpdir(), 'archplanner-test-'));
    const db = await startEmbeddedDb({
      dir: join(dir, 'data'),
      port: await freePort(),
      password: 'test_only',
      database: 'archplanner_test',
      persistent: false,
    });
    url = db.url;
    cleanup = async () => {
      await db.stop();
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    };
  }

  execSync('npx prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
  project.provide('databaseUrl', url);
  return cleanup;
}
