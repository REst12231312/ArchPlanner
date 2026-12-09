import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;
let manager: Awaited<ReturnType<Awaited<ReturnType<typeof addMember>>['session']>>;
let png: Buffer;

beforeAll(async () => {
  a = await registerCompany(app, 'Компания A');
  b = await registerCompany(app, 'Компания B');
  manager = await (await addMember(app, a, 'manager')).session();
  png = await sharp({ create: { width: 800, height: 400, channels: 3, background: '#a87b4f' } })
    .png()
    .toBuffer();
});

const product = (patch: object = {}) => ({
  name: 'Дуб Алтай',
  category: 'laminate',
  priceMinor: 550_000,
  saleUnit: 'pack',
  packAreaM2: 2.4,
  defaultWastePercent: 10,
  ...patch,
});

const create = (client: Client, patch: object = {}) =>
  client.post('/products').send(product(patch));

const upload = (client: Client, data: Buffer, purpose = 'texture', type = 'image/png') =>
  client.post(`/files?purpose=${purpose}`).set('Content-Type', type).send(data);

describe('каталог', () => {
  it('создаёт товар за упаковку и за м²', async () => {
    const pack = await create(a);
    expect(pack.status).toBe(201);
    expect(pack.body.product).toMatchObject({ priceMinor: 550_000, packAreaM2: 2.4, active: true });

    const perMeter = await create(a, { saleUnit: 'm2', packAreaM2: null });
    expect(perMeter.status).toBe(201);
  });

  it.each([
    { priceMinor: 0 },
    { priceMinor: -100 },
    { priceMinor: 10.5 },
    { priceMinor: '100' },
    { packAreaM2: 0 },
    { packAreaM2: -2 },
    { defaultWastePercent: -1 },
    { defaultWastePercent: 51 },
    { defaultWastePercent: undefined },
    { saleUnit: 'box' },
  ])('отклоняет %o', async (patch) => {
    expect((await create(a, patch)).status).toBe(400);
  });

  it('упаковочный товар без площади упаковки → 422, в том числе при изменении', async () => {
    expect((await create(a, { packAreaM2: null })).status).toBe(422);

    const { body } = await create(a, { saleUnit: 'm2', packAreaM2: null });
    const res = await a.patch(`/products/${body.product.id}`).send({ saleUnit: 'pack' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PACK_AREA_REQUIRED');
  });

  it('частичное изменение не стирает остальные поля', async () => {
    const { body } = await create(a, { brand: 'Бренд', description: 'Описание' });
    const res = await a.patch(`/products/${body.product.id}`).send({ priceMinor: 600_000 });
    expect(res.body.product).toMatchObject({
      priceMinor: 600_000,
      brand: 'Бренд',
      description: 'Описание',
      packAreaM2: 2.4,
    });
  });

  it('SKU уникален внутри компании, но не между компаниями; пустой SKU не конфликтует', async () => {
    const sku = `SKU-${randomUUID()}`;
    expect((await create(a, { sku })).status).toBe(201);
    const duplicate = await create(a, { sku });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('SKU_TAKEN');
    expect((await create(b, { sku })).status).toBe(201);
    expect((await create(a, { sku: '' })).status).toBe(201);
    expect((await create(a, { sku: '' })).status).toBe(201);
  });

  it('архивный товар скрыт из активных, но не удаляется', async () => {
    const name = `Архивный ${randomUUID()}`;
    const { body } = await create(a, { name });
    await a.patch(`/products/${body.product.id}`).send({ active: false });

    const find = async (status: string) =>
      (await a.get(`/products?status=${status}&query=${encodeURIComponent(name)}`)).body.items;
    expect(await find('active')).toHaveLength(0);
    expect(await find('archived')).toHaveLength(1);
    expect((await a.get(`/products/${body.product.id}`)).status).toBe(200);
  });

  it('поиск по кириллице без учёта регистра; % не является маской', async () => {
    const marker = randomUUID();
    await create(a, { name: `Ясень Северный ${marker}` });
    const search = async (q: string) =>
      (await a.get(`/products?query=${encodeURIComponent(q)}`)).body.pageInfo.total;
    expect(await search(`ЯСЕНЬ СЕВЕРНЫЙ ${marker}`)).toBe(1);
    expect(await search(`ясень%${marker}`)).toBe(0);
  });

  it('пагинация ограничена и сообщает общее число', async () => {
    const res = await a.get('/products?limit=2&page=2');
    expect(res.body.items).toHaveLength(2);
    expect(res.body.pageInfo.total).toBeGreaterThan(3);
    expect((await a.get('/products?limit=1000')).status).toBe(400);
  });

  it('менеджер читает каталог, но не изменяет его и не загружает файлы', async () => {
    const { body } = await create(a);
    expect((await manager.get('/products')).status).toBe(200);
    expect((await manager.post('/products').send(product())).status).toBe(403);
    const patch = await manager.patch(`/products/${body.product.id}`).send({ priceMinor: 1 });
    expect(patch.status).toBe(403);
    expect((await upload(manager as Client, png)).status).toBe(403);
  });

  it('без сессии каталог недоступен', async () => {
    expect((await request(app).get('/api/v1/products')).status).toBe(401);
  });
});

describe('файлы', () => {
  it('загружает изображение, перекодирует в WebP и отдаёт превью', async () => {
    const res = await upload(a, png);
    expect(res.status).toBe(201);

    const full = await a.get(`/files/${res.body.file.id}`);
    expect(full.headers['content-type']).toBe('image/webp');
    const thumb = await a.get(`/files/${res.body.file.id}?variant=thumb`);
    expect((await sharp(thumb.body as Buffer).metadata()).width).toBe(320);

    const linked = await create(a, {
      textureFileId: res.body.file.id,
      textureWidthM: 1.28,
      textureHeightM: 0.64,
    });
    expect(linked.status).toBe(201);
    expect(linked.body.product.texture.id).toBe(res.body.file.id);
  });

  it.each([
    ['текст под видом PNG', Buffer.from('<script>alert(1)</script>'), 'image/png'],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/png'],
    ['неподдерживаемый Content-Type', Buffer.from('GIF89a'), 'image/gif'],
  ])('отклоняет: %s', async (_name, data, type) => {
    const res = await upload(a, data, 'image', type);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_IMAGE');
  });

  it('слишком большой файл → 413', async () => {
    const res = await upload(a, Buffer.alloc(8 * 1024 * 1024 + 1), 'image');
    expect(res.status).toBe(413);
  });

  it('файл с другим назначением нельзя привязать как фото', async () => {
    const { body } = await upload(a, png, 'texture');
    expect((await create(a, { imageFileId: body.file.id })).status).toBe(422);
  });
});

describe('tenant isolation: каталог и файлы', () => {
  it('компания B не видит и не изменяет товар компании A', async () => {
    const name = `Секретный ${randomUUID()}`;
    const { body } = await create(a, { name });
    const id = body.product.id;

    expect((await b.get(`/products/${id}`)).status).toBe(404);
    expect((await b.patch(`/products/${id}`).send({ priceMinor: 1 })).status).toBe(404);
    expect(JSON.stringify((await b.get('/products?status=all&limit=100')).body)).not.toContain(
      name,
    );
    expect((await a.get(`/products/${id}`)).body.product.priceMinor).toBe(550_000);
  });

  it('чужой файл нельзя скачать или привязать к своему товару', async () => {
    const { body } = await upload(a, png);
    expect((await b.get(`/files/${body.file.id}`)).status).toBe(404);
    const res = await create(b, { textureFileId: body.file.id });
    expect(res.status).toBe(422);
    const random = await create(b, { textureFileId: randomUUID() });
    expect(res.body).toEqual(random.body);
  });
});

describe('характеристики, наличие и сортировка', () => {
  it('сохраняет характеристики; наличие по умолчанию «в наличии» и не мешает расчёту', async () => {
    const res = await create(a, { thicknessMm: 8.5, wearClass: '33', availability: 'on_order' });
    expect(res.body.product).toMatchObject({
      thicknessMm: 8.5,
      wearClass: '33',
      availability: 'on_order',
    });
    expect((await create(a)).body.product.availability).toBe('in_stock');
    const patched = await a
      .patch(`/products/${res.body.product.id}`)
      .send({ availability: 'in_stock' });
    expect(patched.body.product).toMatchObject({ availability: 'in_stock', thicknessMm: 8.5 });
  });

  it.each([{ thicknessMm: 0 }, { thicknessMm: 101 }, { availability: 'sold' }])(
    'отклоняет %o',
    async (patch) => {
      expect((await create(a, patch)).status).toBe(400);
    },
  );

  it('считает цену м² и сортирует по ней независимо от единицы продажи', async () => {
    const brand = `Бренд ${randomUUID().slice(0, 8)}`;
    const pack = await create(a, { name: 'Бук', brand, priceMinor: 1_320_000, packAreaM2: 2.4 });
    const meter = await create(a, {
      name: 'Ару',
      brand,
      saleUnit: 'm2',
      packAreaM2: null,
      priceMinor: 600_000,
    });
    expect(pack.body.product.pricePerM2Minor).toBe(550_000);
    expect(meter.body.product.pricePerM2Minor).toBe(600_000);

    const names = async (sort: string) =>
      (await a.get(`/products?brand=${encodeURIComponent(brand)}&sort=${sort}`)).body.items.map(
        (p: { name: string }) => p.name,
      );
    expect(await names('price_asc')).toEqual(['Бук', 'Ару']);
    expect(await names('price_desc')).toEqual(['Ару', 'Бук']);
    expect(await names('name')).toEqual(['Ару', 'Бук']);
    expect(await names('new')).toEqual(['Ару', 'Бук']);

    expect((await a.get('/products/brands')).body.items).toContain(brand);
    expect((await b.get('/products/brands')).body.items).not.toContain(brand);
  });

  it('фильтр по наличию', async () => {
    const brand = `Склад ${randomUUID().slice(0, 8)}`;
    await create(a, { brand, availability: 'on_order' });
    await create(a, { brand });
    const total = async (availability: string) =>
      (await a.get(`/products?brand=${encodeURIComponent(brand)}&availability=${availability}`))
        .body.pageInfo.total;
    expect(await total('on_order')).toBe(1);
    expect(await total('in_stock')).toBe(1);
  });
});
