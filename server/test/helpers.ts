import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { inject } from 'vitest';
import { createApp } from '../src/app.js';
import type { RateLimits } from '../src/modules/auth/auth.routes.js';
import { createLocalStorage } from '../src/modules/files/storage.js';
import { createDb } from '../src/shared/db.js';
import { loadEnv } from '../src/shared/env.js';

export const ORIGIN = 'http://localhost:5173';
export const PASSWORD = 'correct-horse-battery';
export const TEMPORARY_PASSWORD = 'temporary-password-1';

const NO_LIMITS: RateLimits = { loginPerIp: 1000, loginPerEmail: 1000, registerPerIp: 1000 };

export const setupApp = (options: { rateLimits?: RateLimits; production?: boolean } = {}) => {
  const databaseUrl = inject('databaseUrl');
  const db = createDb(databaseUrl);
  const base = loadEnv({ DATABASE_URL: databaseUrl, NODE_ENV: 'test' });
  // Режим production проверяется только по поведению приложения; origin остаётся тестовым.
  const env = options.production ? { ...base, NODE_ENV: 'production' as const } : base;
  const storage = createLocalStorage(join(tmpdir(), 'archplanner-test-uploads', randomUUID()));
  const app = createApp({ db, env, storage, rateLimits: options.rateLimits ?? NO_LIMITS });
  return { app, db };
};

export type App = ReturnType<typeof setupApp>['app'];

export const uniqueEmail = () => `user-${randomUUID()}@example.test`;

export const post = (app: App, path: string) =>
  request(app).post(`/api/v1${path}`).set('Origin', ORIGIN);

const cookieOf = (res: request.Response) =>
  String((res.headers['set-cookie'] as unknown as string[])[0]).split(';')[0] ?? '';

const client = (app: App, res: request.Response) => {
  const cookie = cookieOf(res);
  const csrf = res.body.csrfToken as string;
  const sign = (req: request.Test) =>
    req.set('Origin', ORIGIN).set('Cookie', cookie).set('X-CSRF-Token', csrf);
  return {
    cookie,
    body: res.body,
    get: (path: string) => request(app).get(`/api/v1${path}`).set('Cookie', cookie),
    post: (path: string) => sign(request(app).post(`/api/v1${path}`)),
    patch: (path: string) => sign(request(app).patch(`/api/v1${path}`)),
    put: (path: string) => sign(request(app).put(`/api/v1${path}`)),
  };
};

export const registerCompany = async (app: App, companyName = 'Тестовый магазин') => {
  const email = uniqueEmail();
  const res = await post(app, '/auth/register').send({
    companyName,
    fullName: 'Владелец',
    email,
    password: PASSWORD,
  });
  if (res.status !== 201) throw new Error(`register: ${res.status}`);
  return { ...client(app, res), email };
};

export const loginAs = async (app: App, email: string, password = PASSWORD) => {
  const res = await post(app, '/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login: ${res.status}`);
  return client(app, res);
};

/** Создаёт сотрудника и сразу меняет временный пароль: дальше он входит с PASSWORD. */
export const addMember = async (
  app: App,
  actor: Awaited<ReturnType<typeof registerCompany>>,
  role: 'admin' | 'manager',
) => {
  const email = uniqueEmail();
  const res = await actor
    .post('/members')
    .send({ fullName: 'Сотрудник', email, password: TEMPORARY_PASSWORD, role });
  if (res.status !== 201) throw new Error(`addMember: ${res.status}`);
  const first = await loginAs(app, email, TEMPORARY_PASSWORD);
  const changed = await first
    .post('/auth/change-password')
    .send({ currentPassword: TEMPORARY_PASSWORD, newPassword: PASSWORD });
  if (changed.status !== 204) throw new Error(`activate: ${changed.status}`);
  return { id: res.body.member.id as string, email, session: () => loginAs(app, email) };
};
