import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { addMember, PASSWORD, post, registerCompany, setupApp, uniqueEmail } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

const newMember = (role: string) => ({
  fullName: 'Новый сотрудник',
  email: uniqueEmail(),
  password: PASSWORD,
  role,
});

describe('роли в API', () => {
  it('администратор создаёт менеджера, но не администратора', async () => {
    const owner = await registerCompany(app);
    const admin = await (await addMember(app, owner, 'admin')).session();

    expect((await admin.post('/members').send(newMember('manager'))).status).toBe(201);
    expect((await admin.post('/members').send(newMember('admin'))).status).toBe(403);
  });

  it('менеджер не видит и не изменяет сотрудников', async () => {
    const owner = await registerCompany(app);
    const colleague = await addMember(app, owner, 'manager');
    const manager = await (await addMember(app, owner, 'manager')).session();

    expect((await manager.get('/members')).status).toBe(403);
    expect((await manager.post('/members').send(newMember('manager'))).status).toBe(403);
    const patch = await manager.patch(`/members/${colleague.id}`).send({ status: 'disabled' });
    expect(patch.status).toBe(403);
  });

  it('никто не назначает owner и не изменяет владельца или себя', async () => {
    const owner = await registerCompany(app);
    const adminRecord = await addMember(app, owner, 'admin');
    const admin = await adminRecord.session();
    const list = await owner.get('/members');
    const ownerId = list.body.items.find((m: { role: string }) => m.role === 'owner').id;

    expect((await owner.post('/members').send(newMember('owner'))).status).toBe(400);
    expect((await owner.patch(`/members/${ownerId}`).send({ status: 'disabled' })).status).toBe(
      403,
    );
    expect((await admin.patch(`/members/${ownerId}`).send({ role: 'manager' })).status).toBe(403);
    expect(
      (await admin.patch(`/members/${adminRecord.id}`).send({ status: 'disabled' })).status,
    ).toBe(403);
  });

  it('смена роли действует сразу на открытую сессию', async () => {
    const owner = await registerCompany(app);
    const record = await addMember(app, owner, 'admin');
    const admin = await record.session();
    await owner.patch(`/members/${record.id}`).send({ role: 'manager' });
    expect((await admin.get('/members')).status).toBe(403);
  });

  it('отключённый сотрудник теряет сессию и не может войти', async () => {
    const owner = await registerCompany(app);
    const record = await addMember(app, owner, 'manager');
    const manager = await record.session();

    const res = await owner.patch(`/members/${record.id}`).send({ status: 'disabled' });

    expect(res.body.member.status).toBe('disabled');
    expect((await manager.get('/me')).status).toBe(401);
    const login = await post(app, '/auth/login').send({ email: record.email, password: PASSWORD });
    expect(login.status).toBe(401);
  });
});

describe('изоляция компаний (tenant isolation)', () => {
  it('компания A не видит сотрудников компании B', async () => {
    const a = await registerCompany(app, 'Компания A');
    const b = await registerCompany(app, 'Компания B');
    const hidden = await addMember(app, b, 'manager');

    const list = await a.get(`/members?companyId=${b.body.company.id}`);

    expect(list.status).toBe(200);
    expect(list.body.pageInfo.total).toBe(1);
    expect(JSON.stringify(list.body)).not.toContain(hidden.email);
  });

  it('чужой ID неотличим от несуществующего и не изменяется', async () => {
    const a = await registerCompany(app, 'Компания A');
    const b = await registerCompany(app, 'Компания B');
    const victim = await addMember(app, b, 'manager');

    const foreign = await a.patch(`/members/${victim.id}`).send({ status: 'disabled' });
    const missing = await a.patch(`/members/${randomUUID()}`).send({ status: 'disabled' });
    const malformed = await a.patch('/members/123').send({ status: 'disabled' });

    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual(missing.body);
    expect(foreign.body).toEqual(malformed.body);
    const row = await db.companyMember.findUniqueOrThrow({ where: { id: victim.id } });
    expect(row.status).toBe('ACTIVE');
  });

  it('companyId из тела запроса не принимается', async () => {
    const a = await registerCompany(app, 'Компания A');
    const b = await registerCompany(app, 'Компания B');
    const res = await a
      .post('/members')
      .send({ ...newMember('manager'), companyId: b.body.company.id });
    expect(res.status).toBe(400);
    expect((await b.get('/members')).body.pageInfo.total).toBe(1);
  });

  it('CSRF-токен чужой сессии не подходит', async () => {
    const a = await registerCompany(app, 'Компания A');
    const b = await registerCompany(app, 'Компания B');
    const res = await a
      .post('/members')
      .set('X-CSRF-Token', b.body.csrfToken)
      .send(newMember('manager'));
    expect(res.status).toBe(403);
  });
});
