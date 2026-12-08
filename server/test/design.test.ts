import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;

beforeAll(async () => {
  a = await registerCompany(app, 'Компания A');
  b = await registerCompany(app, 'Компания B');
});

const newProduct = async (client: Client = a) =>
  (
    await client.post('/products').send({
      name: 'Дуб',
      category: 'laminate',
      priceMinor: 100_000,
      saleUnit: 'm2',
      defaultWastePercent: 5,
    })
  ).body.product.id as string;

const newRoom = async () => {
  const customer = (await a.post('/customers').send({ name: 'Клиент' })).body.customer.id;
  const project = (await a.post('/projects').send({ customerId: customer, name: 'Зал' })).body
    .project.id as string;
  const room = (
    await a
      .post(`/projects/${project}/rooms`)
      .send({ name: 'Комната', lengthM: 5, widthM: 4, heightM: 2.7 })
  ).body.room;
  return { project, id: room.id as string };
};

const floor = (productId: string, patch: object = {}) => ({
  productId,
  textureScale: [1, 1],
  rotationDeg: 0,
  ...patch,
});

const design = (patch: object = {}) => ({
  schemaVersion: 1,
  units: 'm',
  room: { length: 5, width: 4, height: 2.7 },
  floor: null,
  walls: { color: '#f2f0ea' },
  variants: [] as string[],
  ...patch,
});

const save = (id: string, version: number, patch: object = {}, client: Client = a) =>
  client.put(`/rooms/${id}/design`).send({ version, designJson: design(patch) });

describe('PUT /rooms/:id/design', () => {
  it('сохраняет геометрию, материал и стены и восстанавливает их', async () => {
    const { project, id } = await newRoom();
    const productId = await newProduct();
    const changes = {
      room: { length: 6.25, width: 4, height: 3 },
      floor: floor(productId, { textureScale: [1.5, 1.5], rotationDeg: 45 }),
      walls: { color: '#aabbcc' },
    };

    const res = await save(id, 1, changes);
    expect(res.status).toBe(200);
    expect(res.body.room.version).toBe(2);

    const restored = (await a.get(`/projects/${project}`)).body.rooms[0];
    expect(restored.designJson).toEqual(design(changes));
    expect(restored).toMatchObject({ lengthM: 6.25, heightM: 3, floorProduct: { id: productId } });
  });

  it('повтор того же сохранения не создаёт новую версию и не даёт конфликт', async () => {
    const { id } = await newRoom();
    const productId = await newProduct();
    const changes = { floor: floor(productId) };

    expect((await save(id, 1, changes)).body.room.version).toBe(2);
    const retry = await save(id, 1, changes);
    expect(retry.status).toBe(200);
    expect(retry.body.room.version).toBe(2);
    expect(await db.materialAssignment.count({ where: { roomId: id } })).toBe(1);
  });

  it('другие изменения с устаревшей версией → 409, сохранённое не меняется', async () => {
    const { project, id } = await newRoom();
    const productId = await newProduct();
    await save(id, 1, { walls: { color: '#111111' } });

    const stale = await save(id, 1, { floor: floor(productId) });

    expect(stale.status).toBe(409);
    expect(stale.body.error.details).toEqual({ currentVersion: 2 });
    const saved = (await a.get(`/projects/${project}`)).body.rooms[0].designJson;
    expect(saved).toEqual(design({ walls: { color: '#111111' } }));
  });

  it('материал можно снять', async () => {
    const { id } = await newRoom();
    await save(id, 1, { floor: floor(await newProduct()) });
    const res = await save(id, 2);
    expect(res.body.room.designJson.floor).toBeNull();
    expect(res.body.room.floorProduct).toBeNull();
  });

  it('архивный товар остаётся на полу, но заново не выбирается', async () => {
    const { project, id } = await newRoom();
    const productId = await newProduct();
    await save(id, 1, { floor: floor(productId) });
    await a.patch(`/products/${productId}`).send({ active: false });

    const rotated = await save(id, 2, { floor: floor(productId, { rotationDeg: 90 }) });
    expect(rotated.status).toBe(200);
    expect((await a.get(`/projects/${project}`)).body.rooms[0].floorProduct.active).toBe(false);

    const other = await newRoom();
    expect((await save(other.id, 1, { floor: floor(productId) })).status).toBe(422);
  });

  it.each([
    { schemaVersion: 2 },
    { units: 'cm' },
    { script: 'alert(1)' },
    { walls: { color: 'red' } },
    { walls: { color: '#fff', onload: 'x' } },
    { room: { length: 0, width: 4, height: 2.7 } },
    { floor: { productId: 'x', textureScale: [1, 1], rotationDeg: 0 } },
    { floor: floor(randomUUID(), { textureScale: [0, 1] }) },
    { floor: floor(randomUUID(), { rotationDeg: 360 }) },
  ])('отклоняет %o', async (patch) => {
    const { id } = await newRoom();
    expect((await save(id, 1, patch)).status).toBe(400);
  });

  it('tenant isolation: чужую комнату и чужой товар использовать нельзя', async () => {
    const { id } = await newRoom();
    expect((await save(id, 1, {}, b)).status).toBe(404);

    const foreign = await save(id, 1, { floor: floor(await newProduct(b)) });
    expect(foreign.status).toBe(422);
    expect(foreign.body.error.code).toBe('INVALID_PRODUCT');
  });

  it('требует CSRF-токен', async () => {
    const { id } = await newRoom();
    const res = await save(id, 1).set('X-CSRF-Token', 'wrong');
    expect(res.status).toBe(403);
  });
});

describe('варианты для сравнения', () => {
  it('сохраняются вместе с комнатой, архивный остаётся, новый архивный не добавляется', async () => {
    const { project, id } = await newRoom();
    const [first, second, third] = [await newProduct(), await newProduct(), await newProduct()];

    const res = await save(id, 1, { floor: floor(first), variants: [first, second] });
    expect(res.status).toBe(200);
    await a.patch(`/products/${second}`).send({ active: false });
    await a.patch(`/products/${third}`).send({ active: false });

    expect((await save(id, 2, { floor: floor(first), variants: [second, first] })).status).toBe(
      200,
    );
    const saved = (await a.get(`/projects/${project}`)).body.rooms[0].designJson;
    expect(saved.variants).toEqual([second, first]);
    expect((await save(id, 3, { variants: [first, third] })).status).toBe(422);
  });

  it('без поля variants принимается пустой список', async () => {
    const { id } = await newRoom();
    const old: Partial<ReturnType<typeof design>> = design({ walls: { color: '#000000' } });
    delete old.variants;
    const res = await a.put(`/rooms/${id}/design`).send({ version: 1, designJson: old });
    expect(res.body.room.designJson.variants).toEqual([]);
  });

  it.each([
    ['не больше шести', Array.from({ length: 7 }, () => randomUUID())],
    ['без повторов', ['x', 'x'].map(() => '11111111-1111-4111-8111-111111111111')],
    ['только идентификаторы', ['abc']],
  ])('%s', async (_name, variants) => {
    const { id } = await newRoom();
    expect((await save(id, 1, { variants })).status).toBe(400);
  });

  it('чужой товар в вариантах не принимается', async () => {
    const { id } = await newRoom();
    expect((await save(id, 1, { variants: [await newProduct(b)] })).status).toBe(422);
  });
});
