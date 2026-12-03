import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;

beforeAll(async () => {
  a = await registerCompany(app, 'Компания A');
  b = await registerCompany(app, 'Компания B');
});

describe('клиенты', () => {
  it('менеджер создаёт и изменяет клиента, пустые поля очищаются', async () => {
    const manager = await (await addMember(app, a, 'manager')).session();
    const created = await manager
      .post('/customers')
      .send({ name: 'Алия', phone: '+7 (700) 000-00-00', email: '', notes: 'Кухня' });
    expect(created.status).toBe(201);
    expect(created.body.customer.email).toBeNull();

    const id = created.body.customer.id;
    const res = await manager.patch(`/customers/${id}`).send({ notes: '' });
    expect(res.body.customer).toMatchObject({ notes: null, phone: '+7 (700) 000-00-00' });
  });

  it.each([{ name: '' }, { phone: 'позвонить' }, { email: 'не-email' }, { companyId: 'x' }])(
    'отклоняет %o',
    async (patch) => {
      const res = await a.post('/customers').send({ name: 'Клиент', ...patch });
      expect(res.status).toBe(400);
    },
  );

  it('поиск по имени и цифрам телефона; архив вместо удаления', async () => {
    const name = `Серік ${randomUUID()}`;
    const { body } = await a.post('/customers').send({ name, phone: '+7 (701) 555-12-34' });
    const count = async (q: string, status = 'active') =>
      (await a.get(`/customers?status=${status}&query=${encodeURIComponent(q)}`)).body.pageInfo
        .total;

    expect(await count(name.toUpperCase())).toBe(1);
    expect(await count('77015551234')).toBe(1);

    const archived = await a.patch(`/customers/${body.customer.id}`).send({ archived: true });
    expect(archived.body.customer.archivedAt).not.toBeNull();
    expect(await count(name)).toBe(0);
    expect(await count(name, 'archived')).toBe(1);
  });

  it('tenant isolation: чужой клиент → 404 и не виден в списке', async () => {
    const name = `Чужой ${randomUUID()}`;
    const { body } = await a.post('/customers').send({ name });
    const id = body.customer.id;

    expect((await b.get(`/customers/${id}`)).status).toBe(404);
    expect((await b.patch(`/customers/${id}`).send({ archived: true })).status).toBe(404);
    expect((await b.get('/customers?status=all')).body.pageInfo.total).toBe(0);
    expect((await a.get(`/customers/${id}`)).body.customer.archivedAt).toBeNull();
  });
});
