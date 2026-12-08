import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;
let customerId: string;
let productId: string;

beforeAll(async () => {
  a = await registerCompany(app, 'Сводка');
  b = await registerCompany(app, 'Чужая');
  await a
    .patch('/company')
    .send({ bin: '123456789012', address: 'Тест', phone: '+7 700 000 00 00' });
  customerId = (await a.post('/customers').send({ name: 'Клиент' })).body.customer.id;
  productId = (
    await a.post('/products').send({
      name: 'Дуб',
      category: 'laminate',
      priceMinor: 1_320_000,
      saleUnit: 'pack',
      packAreaM2: 2.4,
      defaultWastePercent: 10,
    })
  ).body.product.id;
});

const newProject = async (name: string) =>
  (await a.post('/projects').send({ customerId, name })).body.project.id as string;

/** Проект с комнатой, покрытием и сметой. */
const fullProject = async (name: string) => {
  const id = await newProject(name);
  const { room } = (
    await a.post(`/projects/${id}/rooms`).send({ name: 'Зал', lengthM: 5, widthM: 4, heightM: 2.7 })
  ).body;
  await a.put(`/rooms/${room.id}/design`).send({
    version: 1,
    designJson: {
      ...room.designJson,
      floor: { productId, textureScale: [1, 1], rotationDeg: 0 },
      variants: [productId],
    },
  });
  const estimateId = (
    await a.post(`/projects/${id}/estimates`).send({ roomId: room.id, productId })
  ).body.estimate.id as string;
  return { id, roomId: room.id as string, estimateId };
};

describe('карточки проектов', () => {
  it('содержат комнату, покрытие и сумму: сначала смета, потом предложение', async () => {
    const name = 'Карточка';
    const p = await fullProject(name);
    const item = async () =>
      (await a.get(`/projects?query=${encodeURIComponent(name)}`)).body.items[0];

    expect(await item()).toMatchObject({
      summary: {
        room: { lengthM: 5, widthM: 4, heightM: 2.7, wallColor: '#f2f0ea' },
        material: { name: 'Дуб', textureUrl: null },
        amountMinor: 13_200_000,
        amountFrom: 'estimate',
      },
    });

    await a.post(`/projects/${p.id}/quotes`).send({ estimateId: p.estimateId });
    await a.post(`/projects/${p.id}/estimates`).send({
      roomId: p.roomId,
      productId,
      wastePercent: 50,
    });
    expect((await item()).summary).toMatchObject({
      amountMinor: 13_200_000,
      amountFrom: 'quote',
    });
  });

  it('сортируются по названию, дате создания и изменения', async () => {
    const ids = [await newProject('Яяя сортировка'), await newProject('Ааа сортировка')];
    const order = async (sort: string) =>
      (
        await a.get(`/projects?query=${encodeURIComponent('сортировка')}&sort=${sort}`)
      ).body.items.map((p: { id: string }) => p.id);

    expect(await order('name')).toEqual([ids[1], ids[0]]);
    expect(await order('created')).toEqual([ids[1], ids[0]]);
    await a.patch(`/projects/${ids[0]}`).send({ version: 1, status: 'won' });
    expect(await order('updated')).toEqual(ids);
    expect((await a.get('/projects?sort=price')).status).toBe(400);
  });
});

describe('дублирование проекта', () => {
  it('копирует комнату и дизайн, но не сметы и предложения', async () => {
    const source = await fullProject('Оригинал');
    await a.patch(`/projects/${source.id}`).send({ version: 2, status: 'won' });
    const manager = (await (await addMember(app, a, 'manager')).session()) as Client;

    const res = await manager.post(`/projects/${source.id}/duplicate`);

    expect(res.status).toBe(201);
    expect(res.body.project).toMatchObject({
      name: 'Оригинал (копия)',
      status: 'draft',
      version: 1,
      owner: { userId: manager.body.user.id },
    });
    const original = (await a.get(`/projects/${source.id}`)).body;
    const copy = (await a.get(`/projects/${res.body.project.id}`)).body;
    expect(copy.rooms[0].id).not.toBe(original.rooms[0].id);
    expect(copy.rooms[0].designJson).toEqual(original.rooms[0].designJson);
    expect((await a.get(`/projects/${res.body.project.id}/estimates`)).body.pageInfo.total).toBe(0);
  });

  it('длинное название укорачивается, архивному клиенту копия не создаётся', async () => {
    const long = await newProject('x'.repeat(200));
    const res = await a.post(`/projects/${long}/duplicate`);
    expect(res.body.project.name).toHaveLength(200);

    const other = (await a.post('/customers').send({ name: 'Уходящий' })).body.customer.id;
    const id = (await a.post('/projects').send({ customerId: other, name: 'Зал' })).body.project.id;
    await a.patch(`/customers/${other}`).send({ archived: true });
    expect((await a.post(`/projects/${id}/duplicate`)).status).toBe(422);
  });

  it('чужой проект не дублируется', async () => {
    const id = await newProject('Закрытый');
    expect((await b.post(`/projects/${id}/duplicate`)).status).toBe(404);
  });
});

describe('GET /dashboard', () => {
  it('считает проекты и только последнее предложение каждого', async () => {
    const fresh = await registerCompany(app, 'Пустая');
    expect((await fresh.get('/dashboard')).body).toMatchObject({
      projects: { total: 0, active: 0, won: 0 },
      offers: { count: 0, totalMinor: 0 },
      activity: [],
    });

    const before = (await a.get('/dashboard')).body;
    const p = await fullProject('Для сводки');
    await a.post(`/projects/${p.id}/quotes`).send({ estimateId: p.estimateId });
    await a.post(`/projects/${p.id}/quotes`).send({ estimateId: p.estimateId });
    const after = (await a.get('/dashboard')).body;

    expect(after.projects.total).toBe(before.projects.total + 1);
    expect(after.offers.count).toBe(before.offers.count + 1);
    expect(after.offers.totalMinor).toBe(before.offers.totalMinor + 13_200_000);
    expect(after.activity[0]).toMatchObject({ type: 'quote', projectName: 'Для сводки' });
    expect(after.activity.length).toBeLessThanOrEqual(8);
  });

  it('архивные проекты не учитываются, чужие данные не видны', async () => {
    const p = await fullProject('Уйдёт в архив');
    const before = (await a.get('/dashboard')).body.projects.total;
    await a.patch(`/projects/${p.id}`).send({ version: 2, archived: true });
    const after = (await a.get('/dashboard')).body;
    expect(after.projects.total).toBe(before - 1);
    expect(JSON.stringify(after.activity)).not.toContain('Уйдёт в архив');

    const foreign = (await b.get('/dashboard')).body;
    expect(foreign.projects.total).toBe(0);
    expect(foreign.activity).toEqual([]);
  });
});
