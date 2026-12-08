import { createServer, type IncomingMessage } from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { inject } from 'vitest';
import { createApp } from '../src/app.js';
import { createS3Storage } from '../src/modules/files/s3-storage.js';
import { createLocalStorage } from '../src/modules/files/storage.js';
import { createDb } from '../src/shared/db.js';
import { loadEnv } from '../src/shared/env.js';
import { setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

describe('проверка окружения', () => {
  const production = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://x',
    CLIENT_ORIGIN: 'https://app.example.test',
    STORAGE_DRIVER: 's3',
    S3_BUCKET: 'b',
    S3_REGION: 'r',
    S3_ACCESS_KEY_ID: 'test-key',
    S3_SECRET_ACCESS_KEY: 'test-secret',
  };

  it('production с S3 и HTTPS принимается', () => {
    expect(loadEnv(production).STORAGE_DRIVER).toBe('s3');
  });

  it.each([
    { STORAGE_DRIVER: 'local' },
    { CLIENT_ORIGIN: 'http://app.example.test' },
    { S3_BUCKET: '' },
    { S3_SECRET_ACCESS_KEY: undefined },
  ])('отклоняет %o', (patch) => {
    expect(() => loadEnv({ ...production, ...patch })).toThrow();
  });
});

describe('health', () => {
  it('ready проверяет доступность БД', async () => {
    expect((await request(app).get('/api/v1/health/ready')).status).toBe(200);

    const url = 'postgresql://nobody:test_only@localhost:1/none';
    const broken = createDb(url);
    const env = loadEnv({ DATABASE_URL: url, NODE_ENV: 'test' });
    const down = createApp({ db: broken, env, storage: createLocalStorage(tmpdir()) });
    const res = await request(down).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain('nobody');
    await broken.$disconnect();
  });

  it('каждый ответ получает X-Request-Id', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('раздача интерфейса', () => {
  let dist: string;
  let served: ReturnType<typeof createApp>;

  beforeAll(async () => {
    dist = await mkdtemp(join(tmpdir(), 'archplanner-dist-'));
    await mkdir(join(dist, 'assets'));
    await writeFile(join(dist, 'index.html'), '<title>ui</title>');
    await writeFile(join(dist, 'assets', 'app.js'), '1');
    const env = loadEnv({
      DATABASE_URL: inject('databaseUrl'),
      NODE_ENV: 'test',
      CLIENT_DIST: dist,
    });
    served = createApp({ db, env, storage: createLocalStorage(dist) });
  });
  afterAll(() => rm(dist, { recursive: true, force: true }));

  it('страницы приложения отдают index.html, ассеты кешируются', async () => {
    const page = await request(served).get('/projects/123').set('Accept', 'text/html');
    expect(page.text).toContain('<title>ui</title>');
    expect(page.headers['cache-control']).toBe('no-store');
    const asset = await request(served).get('/assets/app.js');
    expect(asset.headers['cache-control']).toContain('immutable');
  });

  it('API и отсутствующие файлы не подменяются страницей', async () => {
    const api = await request(served).get('/api/v1/nope').set('Accept', 'text/html');
    expect(api.status).toBe(404);
    expect(api.body.error.code).toBe('NOT_FOUND');
    expect((await request(served).get('/assets/missing.js')).status).toBe(404);
  });
});

describe('S3-хранилище (против локальной имитации)', () => {
  const objects = new Map<string, Buffer>();
  const seen: IncomingMessage[] = [];
  const server = createServer((req, res) => {
    seen.push(req);
    const key = (req.url ?? '').split('?')[0] ?? '';
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      if (req.method === 'PUT') objects.set(key, Buffer.concat(chunks));
      if (req.method === 'DELETE') objects.delete(key);
      const body = req.method === 'GET' ? objects.get(key) : undefined;
      if (req.method === 'GET' && !body) {
        res.writeHead(404, { 'Content-Type': 'application/xml' });
        res.end('<Error><Code>NoSuchKey</Code><Message>no</Message></Error>');
        return;
      }
      res.writeHead(req.method === 'DELETE' ? 204 : 200);
      res.end(body);
    });
  });
  let storage: ReturnType<typeof createS3Storage>;

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    storage = createS3Storage({
      bucket: 'test-bucket',
      region: 'test-region',
      accessKeyId: 'test-key',
      secretAccessKey: 'test-secret',
      endpoint: `http://127.0.0.1:${port}`,
      forcePathStyle: true,
    });
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  it('сохраняет, читает и удаляет объект подписанными запросами', async () => {
    vi.stubEnv('AWS_EC2_METADATA_DISABLED', 'true');
    const data = Buffer.from([0, 1, 2, 255]);
    await storage.put('company/file.webp', data);

    expect(objects.get('/test-bucket/company/file.webp')?.equals(data)).toBe(true);
    expect((await storage.get('company/file.webp')).equals(data)).toBe(true);
    expect(seen.every((r) => r.headers.authorization?.startsWith('AWS4-HMAC-SHA256'))).toBe(true);

    await storage.remove('company/file.webp');
    await expect(storage.get('company/file.webp')).rejects.toThrow();
  });
});
