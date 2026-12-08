import { afterAll, describe, expect, it } from 'vitest';
import { resetPasswordByEmail } from '../src/modules/auth/password-change.js';
import {
  addMember,
  loginAs,
  PASSWORD,
  post,
  registerCompany,
  setupApp,
  TEMPORARY_PASSWORD,
  uniqueEmail,
} from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
const NEW_PASSWORD = 'another-long-password';

const login = (email: string, password: string) =>
  post(app, '/auth/login').send({ email, password });

const change = (client: Client, currentPassword = PASSWORD, newPassword = NEW_PASSWORD) =>
  client.post('/auth/change-password').send({ currentPassword, newPassword });

describe('смена своего пароля', () => {
  it('меняет пароль и завершает остальные сессии', async () => {
    const owner = await registerCompany(app);
    const second = (await loginAs(app, owner.email)) as Client;

    expect((await change(owner)).status).toBe(204);

    expect((await owner.get('/me')).status).toBe(200);
    expect((await second.get('/me')).status).toBe(401);
    expect((await login(owner.email, PASSWORD)).status).toBe(401);
    expect((await login(owner.email, NEW_PASSWORD)).status).toBe(200);
  });

  it.each([
    ['wrong-current-password', NEW_PASSWORD, 422],
    [PASSWORD, 'short', 400],
    [PASSWORD, PASSWORD, 400],
  ])('текущий «%s», новый «%s» → %i', async (current, next, status) => {
    const owner = await registerCompany(app);
    expect((await change(owner, current, next)).status).toBe(status);
  });
});

describe('временный пароль', () => {
  it('новый сотрудник не видит данные, пока не сменит пароль', async () => {
    const owner = await registerCompany(app);
    const email = uniqueEmail();
    await owner
      .post('/members')
      .send({ fullName: 'Новичок', email, password: TEMPORARY_PASSWORD, role: 'manager' });

    const res = await login(email, TEMPORARY_PASSWORD);
    expect(res.body.mustChangePassword).toBe(true);
    const cookie = String(res.headers['set-cookie']).split(';')[0] ?? '';

    const blocked = await post(app, '/customers')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', res.body.csrfToken)
      .send({ name: 'Клиент' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const changed = await post(app, '/auth/change-password')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', res.body.csrfToken)
      .send({ currentPassword: TEMPORARY_PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(204);
    expect((await login(email, NEW_PASSWORD)).body.mustChangePassword).toBe(false);
  });

  it('владелец сбрасывает пароль сотрудника: старые сессии завершаются', async () => {
    const owner = await registerCompany(app);
    const record = await addMember(app, owner, 'manager');
    const session = (await record.session()) as Client;

    const res = await owner
      .post(`/members/${record.id}/password`)
      .send({ password: TEMPORARY_PASSWORD });

    expect(res.status).toBe(204);
    expect((await session.get('/me')).status).toBe(401);
    expect((await login(record.email, PASSWORD)).status).toBe(401);
    expect((await login(record.email, TEMPORARY_PASSWORD)).body.mustChangePassword).toBe(true);
    expect(await db.activityLog.count({ where: { entityId: record.id } })).toBe(1);
  });

  it('сброс пароля подчиняется ролям и изоляции компаний', async () => {
    const owner = await registerCompany(app);
    const other = await registerCompany(app, 'Чужая компания');
    const adminRecord = await addMember(app, owner, 'admin');
    const second = await addMember(app, owner, 'admin');
    const managerRecord = await addMember(app, owner, 'manager');
    const admin = (await adminRecord.session()) as Client;
    const manager = (await managerRecord.session()) as Client;
    const reset = (client: Client, id: string) =>
      client.post(`/members/${id}/password`).send({ password: TEMPORARY_PASSWORD });
    const ownerId = (await owner.get('/members')).body.items.find(
      (m: { role: string }) => m.role === 'owner',
    ).id;

    expect((await reset(manager, adminRecord.id)).status).toBe(403);
    expect((await reset(admin, second.id)).status).toBe(403);
    expect((await reset(admin, ownerId)).status).toBe(403);
    expect((await reset(owner, ownerId)).status).toBe(403);
    expect((await reset(other, managerRecord.id)).status).toBe(404);
    expect((await reset(admin, managerRecord.id)).status).toBe(204);
  });

  it('восстановление из консоли выдаёт одноразовый пароль', async () => {
    const owner = await registerCompany(app);
    const temporary = await resetPasswordByEmail(db, owner.email.toUpperCase());

    expect(temporary).toHaveLength(16);
    expect((await owner.get('/me')).status).toBe(401);
    expect((await login(owner.email, temporary!)).body.mustChangePassword).toBe(true);
    expect(await resetPasswordByEmail(db, uniqueEmail())).toBeNull();
  });
});
