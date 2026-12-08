import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import {
  loginAs,
  ORIGIN,
  PASSWORD,
  post,
  registerCompany,
  setupApp,
  uniqueEmail,
} from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

const registration = (email = uniqueEmail()) => ({
  companyName: 'Паркет Плюс',
  fullName: 'Айгерим',
  email,
  password: PASSWORD,
});

describe('регистрация', () => {
  it('создаёт компанию и владельца, не раскрывая пароль и хеш', async () => {
    const input = registration();
    const res = await post(app, '/auth/register').send(input);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ role: 'owner', company: { currency: 'KZT' } });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|"password"|argon/i);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);

    const user = await db.user.findUniqueOrThrow({ where: { email: input.email } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('в production cookie имеет Secure и префикс __Host-', async () => {
    const production = setupApp({ production: true });
    const res = await post(production.app, '/auth/register').send(registration());
    expect(String(res.headers['set-cookie'])).toMatch(/^__Host-ap_session=.*Secure/);
    await production.db.$disconnect();
  });

  it('повторный email (в другом регистре) → 409 без «осиротевшей» компании', async () => {
    const input = registration();
    await post(app, '/auth/register').send(input);
    const companyName = `Дубликат ${uniqueEmail()}`;

    const res = await post(app, '/auth/register').send({
      ...input,
      companyName,
      email: input.email.toUpperCase(),
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await db.company.count({ where: { name: companyName } })).toBe(0);
  });

  it.each([{ email: 'не-email' }, { password: 'short' }, { companyName: ' ' }])(
    'отклоняет %o',
    async (patch) => {
      const res = await post(app, '/auth/register').send({ ...registration(), ...patch });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    },
  );
});

describe('вход и сессия', () => {
  it('неверный пароль и неизвестный email дают одинаковый ответ', async () => {
    const owner = await registerCompany(app);
    const wrong = await post(app, '/auth/login').send({ email: owner.email, password: 'wrong' });
    const unknown = await post(app, '/auth/login').send({ email: uniqueEmail(), password: 'x' });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('GET /me: 401 без сессии, 200 с сессией', async () => {
    expect((await request(app).get('/api/v1/me')).status).toBe(401);
    const owner = await registerCompany(app);
    const me = await owner.get('/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(owner.email);
  });

  it('logout отзывает сессию на сервере', async () => {
    const owner = await registerCompany(app);
    const session = await loginAs(app, owner.email);
    expect((await session.post('/auth/logout')).status).toBe(204);
    expect((await session.get('/me')).status).toBe(401);
  });

  it('истёкшая сессия не принимается', async () => {
    const owner = await registerCompany(app);
    await db.session.updateMany({
      where: { member: { companyId: owner.body.company.id } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await owner.get('/me')).status).toBe(401);
  });
});

describe('CSRF', () => {
  it('изменяющий запрос без CSRF-токена → 403', async () => {
    const owner = await registerCompany(app);
    const res = await post(app, '/auth/logout').set('Cookie', owner.cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_TOKEN');
    expect((await owner.get('/me')).status).toBe(200);
  });

  it.each(['https://evil.example', `${ORIGIN}.evil.example`, undefined])(
    'origin %s → 403',
    async (origin) => {
      const req = request(app).post('/api/v1/auth/register');
      if (origin) req.set('Origin', origin);
      const res = await req.send(registration());
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CSRF_ORIGIN');
    },
  );
});

describe('rate limit', () => {
  it('после серии неудачных входов → 429', async () => {
    const limited = setupApp({
      rateLimits: { loginPerIp: 100, loginPerEmail: 3, registerPerIp: 100 },
    });
    const body = { email: uniqueEmail(), password: 'wrong' };
    for (let i = 0; i < 3; i++) {
      expect((await post(limited.app, '/auth/login').send(body)).status).toBe(401);
    }
    const res = await post(limited.app, '/auth/login').send(body);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    await limited.db.$disconnect();
  });
});

describe('«Запомнить меня»', () => {
  const lifetimeDays = async (userId: string) => {
    const session = await db.session.findFirstOrThrow({
      where: { member: { userId } },
      orderBy: { createdAt: 'desc' },
    });
    return Math.round((session.expiresAt.getTime() - session.createdAt.getTime()) / 86_400_000);
  };

  it.each([
    [true, 30, true],
    [false, 1, false],
  ])('remember=%s: сессия %i дн.', async (remember, days, persistent) => {
    const owner = await registerCompany(app);
    const res = await post(app, '/auth/login').send({
      email: owner.email,
      password: PASSWORD,
      remember,
    });
    expect(await lifetimeDays(owner.body.user.id)).toBe(days);
    expect(String(res.headers['set-cookie']).includes('Max-Age')).toBe(persistent);
  });
});
