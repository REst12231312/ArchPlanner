import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;
let manager: Client;

beforeAll(async () => {
  a = await registerCompany(app, 'Компания A');
  b = await registerCompany(app, 'Компания B');
  manager = (await (await addMember(app, a, 'manager')).session()) as Client;
});

const newProduct = async (patch: object = {}, client: Client = a) =>
  (
    await client.post('/products').send({
      name: 'Дуб',
      category: 'laminate',
      priceMinor: 1_320_000,
      saleUnit: 'pack',
      packAreaM2: 2.4,
      defaultWastePercent: 10,
      ...patch,
    })
  ).body.product.id as string;

const setup = async () => {
  const customerId = (await a.post('/customers').send({ name: 'Клиент' })).body.customer.id;
  const projectId = (await a.post('/projects').send({ customerId, name: 'Зал' })).body.project
    .id as string;
  const roomId = (
    await a
      .post(`/projects/${projectId}/rooms`)
      .send({ name: 'Комната', lengthM: 5, widthM: 4, heightM: 2.7 })
  ).body.room.id as string;
  const productId = await newProduct();
  const body = { roomId, productId };
  const create = (patch: object = {}, client: Client = a) =>
    client.post(`/projects/${projectId}/estimates`).send({ ...body, ...patch });
  return { projectId, roomId, productId, body, create };
};

describe('сметы', () => {
  it('менеджер создаёт смету: сервер считает по эталону и меняет статус черновика', async () => {
    const s = await setup();
    const res = await s.create({}, manager);

    expect(res.status).toBe(201);
    expect(res.body.estimate).toMatchObject({
      version: 1,
      totalMinor: 13_200_000,
      input: { areaM2: '20', areaWithWasteM2: '22', coverageM2: '24', wasteOverridden: false },
      items: [{ quantity: '10', unit: 'pack', packCount: 10, lineTotalMinor: 13_200_000 }],
    });
    expect((await a.get(`/projects/${s.projectId}`)).body.project.status).toBe('estimated');
  });

  it('запас можно изменить в конкретной смете, товар при этом не меняется', async () => {
    const s = await setup();
    const res = await s.create({ wastePercent: 0 });
    expect(res.body.estimate).toMatchObject({
      input: { wastePercent: '0', wasteOverridden: true },
      items: [{ packCount: 9 }],
    });
    expect((await a.get(`/products/${s.productId}`)).body.product.defaultWastePercent).toBe(10);
  });

  it('продажа за м²: количество — площадь с запасом', async () => {
    const s = await setup();
    const productId = await newProduct({ saleUnit: 'm2', packAreaM2: null, priceMinor: 550_000 });
    const res = await s.create({ productId });
    expect(res.body.estimate).toMatchObject({
      totalMinor: 12_100_000,
      items: [{ quantity: '22', unit: 'm2', packCount: null }],
    });
  });

  it.each([
    { totalMinor: 1 },
    { priceMinor: 1 },
    { wastePercent: -1 },
    { wastePercent: 51 },
    { wastePercent: 1.005 },
    { roomId: 'x' },
  ])('не принимает %o', async (patch) => {
    expect((await (await setup()).create(patch)).status).toBe(400);
  });

  it('изменение цены, комнаты и архивация товара не меняют созданную смету', async () => {
    const s = await setup();
    const before = (await s.create()).body.estimate;

    await a.patch(`/products/${s.productId}`).send({ priceMinor: 9_999_900, name: 'Новое имя' });
    await a.patch(`/rooms/${s.roomId}`).send({ version: 1, lengthM: 10 });
    const after = (await s.create()).body.estimate;
    await a.patch(`/products/${s.productId}`).send({ active: false });

    expect((await a.get(`/estimates/${before.id}`)).body.estimate).toEqual(before);
    expect(after.version).toBe(2);
    expect(after.totalMinor).toBeGreaterThan(before.totalMinor);

    const archived = await s.create();
    expect(archived.status).toBe(422);
    expect(archived.body.error.code).toBe('INVALID_PRODUCT');
    expect((await a.get(`/projects/${s.projectId}/estimates`)).body.pageInfo.total).toBe(2);
  });

  it('предварительный расчёт совпадает со сметой и ничего не сохраняет', async () => {
    const s = await setup();
    const preview = await a.post(`/projects/${s.projectId}/estimates/preview`).send(s.body);
    expect(preview.status).toBe(200);
    expect(await db.estimate.count({ where: { projectId: s.projectId } })).toBe(0);

    const { estimate } = (await s.create()).body;
    expect(preview.body.preview.totalMinor).toBe(estimate.totalMinor);
    expect(preview.body.preview.items).toEqual(estimate.items);
  });

  it('устаревшая версия комнаты → 409, смета не создаётся', async () => {
    const s = await setup();
    await a.patch(`/rooms/${s.roomId}`).send({ version: 1, lengthM: 6 });
    expect((await s.create({ roomVersion: 1 })).status).toBe(409);
    expect((await s.create({ roomVersion: 2 })).status).toBe(201);
  });

  it('одновременные запросы получают разные номера', async () => {
    const s = await setup();
    const results = await Promise.all([s.create(), s.create(), s.create()]);
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(results.map((r) => r.body.estimate.version).sort()).toEqual([1, 2, 3]);
  });

  it('создание сметы не откатывает более поздний статус', async () => {
    const s = await setup();
    await a.patch(`/projects/${s.projectId}`).send({ version: 1, status: 'proposal_sent' });
    await s.create();
    expect((await a.get(`/projects/${s.projectId}`)).body.project.status).toBe('proposal_sent');
  });

  it('в архивном проекте смета не создаётся', async () => {
    const s = await setup();
    await a.patch(`/projects/${s.projectId}`).send({ version: 1, archived: true });
    expect((await s.create()).status).toBe(422);
  });

  it('tenant isolation: чужие проект, комната, товар и смета недоступны', async () => {
    const s = await setup();
    const { id } = (await s.create()).body.estimate;

    expect((await b.get(`/estimates/${id}`)).status).toBe(404);
    expect((await b.get(`/estimates/${randomUUID()}`)).status).toBe(404);
    expect((await b.get(`/projects/${s.projectId}/estimates`)).status).toBe(404);
    expect((await s.create({}, b)).status).toBe(404);

    const foreignProduct = await newProduct({}, b);
    expect((await s.create({ productId: foreignProduct })).status).toBe(422);
    const otherRoom = (await setup()).roomId;
    expect((await s.create({ roomId: otherRoom })).status).toBe(404);
  });
});
