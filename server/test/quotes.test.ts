import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import request from 'supertest';
import { extractText, getDocumentProxy } from 'unpdf';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;
let manager: Client;
let png: Buffer;

const requisites = {
  bin: '123456789012',
  address: 'г. Алматы, ул. Тестовая, 1',
  phone: '+7 700 000 00 00',
  email: 'shop@example.test',
};

beforeAll(async () => {
  a = await registerCompany(app, 'Паркет Әлемі');
  b = await registerCompany(app, 'Компания B');
  manager = (await (await addMember(app, a, 'manager')).session()) as Client;
  await a.patch('/company').send(requisites);
  await b.patch('/company').send(requisites);
  png = await sharp({ create: { width: 300, height: 100, channels: 3, background: '#1f5fbf' } })
    .png()
    .toBuffer();
});

const setup = async (client: Client = a) => {
  const customerId = (
    await client.post('/customers').send({ name: 'Қасымов Ұлан', phone: '+7 701 111 22 33' })
  ).body.customer.id as string;
  const projectId = (await client.post('/projects').send({ customerId, name: 'Гостиная' })).body
    .project.id as string;
  const roomId = (
    await client
      .post(`/projects/${projectId}/rooms`)
      .send({ name: 'Зал', lengthM: 5, widthM: 4, heightM: 2.7 })
  ).body.room.id as string;
  const productId = (
    await client.post('/products').send({
      name: 'Дуб Алтай',
      sku: `SKU-${randomUUID().slice(0, 8)}`,
      category: 'laminate',
      priceMinor: 1_320_000,
      saleUnit: 'pack',
      packAreaM2: 2.4,
      defaultWastePercent: 10,
    })
  ).body.product.id as string;
  const estimateId = (
    await client.post(`/projects/${projectId}/estimates`).send({ roomId, productId })
  ).body.estimate.id as string;
  const create = (patch: object = {}, as: Client = client) =>
    as.post(`/projects/${projectId}/quotes`).send({ estimateId, ...patch });
  return { customerId, projectId, productId, estimateId, create };
};

const download = (client: Client, id: string) =>
  client
    .get(`/quotes/${id}/pdf`)
    .buffer(true)
    .parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });

const textOf = async (pdf: Buffer) => {
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(pdf)), {
    mergePages: true,
  });
  // Неразрывные пробелы в суммах приводим к обычным.
  return text.replace(/\s+/g, ' ');
};

describe('реквизиты компании', () => {
  it('меняет только владелец; читают все сотрудники', async () => {
    const admin = (await (await addMember(app, a, 'admin')).session()) as Client;
    expect((await admin.patch('/company').send({ address: 'x' })).status).toBe(403);
    expect((await manager.patch('/company').send({ address: 'x' })).status).toBe(403);
    expect((await manager.get('/company')).body.company).toMatchObject(requisites);
  });

  it.each([{ bin: '123' }, { phone: 'abc' }, { email: 'x' }, { currency: 'USD' }])(
    'отклоняет %o',
    async (patch) => {
      expect((await a.patch('/company').send(patch)).status).toBe(400);
    },
  );

  it('логотип загружает только владелец и только в своей компании', async () => {
    const upload = (client: Client) =>
      client.post('/files?purpose=logo').set('Content-Type', 'image/png').send(png);
    const admin = (await (await addMember(app, a, 'admin')).session()) as Client;
    expect((await upload(admin)).status).toBe(403);

    const foreign = (await upload(b)).body.file.id;
    expect((await a.patch('/company').send({ logoFileId: foreign })).status).toBe(422);
  });
});

describe('коммерческое предложение', () => {
  it('менеджер выпускает предложение с номером, снимками и сроком 14 дней', async () => {
    const s = await setup();
    const res = await s.create({ terms: 'Предоплата 50 %' }, manager);

    expect(res.status).toBe(201);
    const { quote } = res.body;
    expect(quote.number).toMatch(/^КП-\d{6}$/);
    expect(quote).toMatchObject({
      status: 'issued',
      totalMinor: 13_200_000,
      company: { name: 'Паркет Әлемі', bin: requisites.bin },
      customer: { name: 'Қасымов Ұлан' },
      projectName: 'Гостиная',
      terms: 'Предоплата 50 %',
    });
    const days = (Date.parse(quote.validUntil) - Date.parse(quote.issuedOn)) / 86_400_000;
    expect(days).toBe(14);
  });

  it('PDF содержит реквизиты, клиента, расчёт, цену и итог (кириллица, казахские буквы, ₸)', async () => {
    const upload = await a.post('/files?purpose=logo').set('Content-Type', 'image/png').send(png);
    await a.patch('/company').send({ logoFileId: upload.body.file.id });
    const s = await setup();
    const { quote } = (await s.create({ terms: 'Самовывоз' })).body;

    const res = await download(a, quote.id);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment');
    const text = await textOf(res.body as Buffer);
    for (const part of [
      'Паркет Әлемі',
      requisites.bin,
      quote.number,
      'Қасымов Ұлан',
      'Гостиная',
      '5 × 4 м',
      '22 м²',
      'Дуб Алтай',
      '13 200 ₸',
      '132 000 ₸',
      'Самовывоз',
      'Без учёта НДС и подрезки',
    ]) {
      expect(text).toContain(part);
    }
  });

  it('изменения цены, товара, клиента и реквизитов не меняют выпущенное предложение', async () => {
    const s = await setup();
    const { quote } = (await s.create()).body;
    const first = (await download(a, quote.id)).body as Buffer;

    await a.patch(`/products/${s.productId}`).send({ priceMinor: 100, name: 'Другое' });
    await a.patch(`/products/${s.productId}`).send({ active: false });
    await a.patch(`/customers/${s.customerId}`).send({ name: 'Новое имя' });
    await a.patch('/company').send({ address: 'Новый адрес' });

    expect((await a.get(`/quotes/${quote.id}`)).body.quote).toEqual(quote);
    expect(((await download(a, quote.id)).body as Buffer).equals(first)).toBe(true);
    await a.patch('/company').send({ address: requisites.address });
  });

  it.each([{ totalMinor: 1 }, { priceMinor: 1 }, { discount: 10 }, { terms: 'x'.repeat(1001) }])(
    'не даёт менять цену или скидку и ограничивает условия',
    async (patch) => {
      expect((await (await setup()).create(patch)).status).toBe(400);
    },
  );

  it('без обязательных реквизитов не выпускается', async () => {
    const fresh = await registerCompany(app, 'Без реквизитов');
    const s = await setup(fresh);
    const res = await s.create();
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('COMPANY_DETAILS_REQUIRED');
    expect(await db.quote.count({ where: { projectId: s.projectId } })).toBe(0);
  });

  it('номера идут подряд внутри компании, в том числе при одновременном выпуске', async () => {
    const fresh = await registerCompany(app, 'Нумерация');
    await fresh.patch('/company').send(requisites);
    const s = await setup(fresh);
    const results = await Promise.all([s.create(), s.create(), s.create()]);
    expect(results.map((r) => r.body.quote.number).sort()).toEqual([
      'КП-000001',
      'КП-000002',
      'КП-000003',
    ]);
  });

  it('журнал фиксирует выпуск и скачивание', async () => {
    const s = await setup();
    const { quote } = (await s.create({}, manager)).body;
    await download(a, quote.id);

    const log = await db.activityLog.findMany({
      where: { entityId: quote.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(log.map((e) => [e.action, e.userId])).toEqual([
      ['quote.created', manager.body.user.id],
      ['quote.pdf_downloaded', a.body.user.id],
    ]);
  });

  it('PDF не доступен без входа, другой компании и через общий маршрут файлов', async () => {
    const s = await setup();
    const { quote } = (await s.create()).body;

    expect((await request(app).get(`/api/v1/quotes/${quote.id}/pdf`)).status).toBe(401);
    expect((await b.get(`/quotes/${quote.id}/pdf`)).status).toBe(404);
    expect((await b.get(`/quotes/${quote.id}`)).status).toBe(404);
    expect((await b.get(`/projects/${s.projectId}/quotes`)).status).toBe(404);

    const { pdfFileId } = await db.quote.findUniqueOrThrow({ where: { id: quote.id } });
    expect(pdfFileId).not.toBeNull();
    expect((await a.get(`/files/${pdfFileId}`)).status).toBe(404);
  });

  it('смету чужого проекта и чужой компании использовать нельзя', async () => {
    const s = await setup();
    const other = await setup();
    const foreign = await setup(b);
    expect((await s.create({ estimateId: other.estimateId })).status).toBe(404);
    expect((await s.create({ estimateId: foreign.estimateId })).status).toBe(404);
    expect((await s.create({}, b)).status).toBe(404);
  });
});

const delivery = { label: 'Доставка', amountMinor: 500_000 };

describe('скидка, доплаты и версии', () => {
  it('скидка применяется к материалам, доплаты — сверху; всё попадает в PDF', async () => {
    const s = await setup();
    const res = await s.create({
      discountPercent: 7.5,
      extras: [delivery, { label: 'Монтаж', amountMinor: 1_000_000 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.quote).toMatchObject({
      subtotalMinor: 13_200_000,
      discountPercent: 7.5,
      discountMinor: 990_000,
      totalMinor: 13_710_000,
      revisionOf: null,
    });
    const text = await textOf((await download(a, res.body.quote.id)).body as Buffer);
    for (const part of ['Скидка 7,5 %', '9 900 ₸', 'Доставка', 'Монтаж', '137 100 ₸']) {
      expect(text).toContain(part);
    }
  });

  it('скидку менеджер дать не может, доплату — может', async () => {
    const s = await setup();
    expect((await s.create({ discountPercent: 1 }, manager)).status).toBe(403);
    const res = await s.create({ extras: [delivery] }, manager);
    expect(res.body.quote.totalMinor).toBe(13_700_000);
  });

  it.each([
    { discountPercent: -1 },
    { discountPercent: 51 },
    { discountPercent: 1.005 },
    { extras: [{ label: '', amountMinor: 1 }] },
    { extras: [{ label: 'x', amountMinor: 0 }] },
    { extras: [{ label: 'x', amountMinor: -5 }] },
    { extras: Array.from({ length: 11 }, () => delivery) },
  ])('отклоняет %o', async (patch) => {
    expect((await (await setup()).create(patch)).status).toBe(400);
  });

  it('новая версия получает свой номер, а прежняя не меняется', async () => {
    const s = await setup();
    const first = (await s.create()).body.quote;
    const second = (await s.create({ revisionOfId: first.id, discountPercent: 10 })).body.quote;

    expect(second.number).not.toBe(first.number);
    expect(second).toMatchObject({ revisionOf: first.number, revisionOfId: first.id });
    expect((await a.get(`/quotes/${first.id}`)).body.quote).toEqual(first);
    const text = await textOf((await download(a, second.id)).body as Buffer);
    expect(text).toContain(`взамен № ${first.number}`);
  });

  it('версией чужого предложения или другого проекта воспользоваться нельзя', async () => {
    const s = await setup();
    const other = (await (await setup()).create()).body.quote;
    expect((await s.create({ revisionOfId: other.id })).status).toBe(404);
    expect((await s.create({ revisionOfId: randomUUID() })).status).toBe(404);
  });

  it('предпросмотр совпадает с выпуском и ничего не сохраняет', async () => {
    const s = await setup();
    const body = { estimateId: s.estimateId, discountPercent: 5, extras: [delivery] };
    const preview = await a.post(`/projects/${s.projectId}/quotes/preview`).send(body);
    expect(preview.status).toBe(200);
    expect(preview.body.document.number).toBeNull();
    expect(await db.quote.count({ where: { projectId: s.projectId } })).toBe(0);

    const { quote } = (await s.create(body)).body;
    expect(preview.body.document.totalMinor).toBe(quote.totalMinor);
    expect(preview.body.document.items).toEqual(quote.items);
    expect((await b.post(`/projects/${s.projectId}/quotes/preview`).send(body)).status).toBe(404);
  });

  it('общий список: поиск по номеру и клиенту, только своя компания', async () => {
    const s = await setup();
    const { quote } = (await s.create()).body;
    const ids = async (client: Client, query: string) =>
      (await client.get(`/quotes?limit=100&query=${encodeURIComponent(query)}`)).body.items.map(
        (q: { id: string }) => q.id,
      );

    expect(await ids(a, quote.number)).toEqual([quote.id]);
    expect(await ids(a, 'ұлан')).toContain(quote.id);
    expect(await ids(b, '')).not.toContain(quote.id);
  });
});

describe('настройки предложений и профиль', () => {
  it('срок действия и условия по умолчанию настраивает владелец', async () => {
    const owner = await registerCompany(app, 'Настройки');
    await owner.patch('/company').send(requisites);
    const res = await owner
      .patch('/company')
      .send({ quoteValidityDays: 30, defaultTerms: 'Оплата 100 %' });
    expect(res.body.company).toMatchObject({ quoteValidityDays: 30, defaultTerms: 'Оплата 100 %' });

    const s = await setup(owner);
    const { quote } = (await s.create()).body;
    const days = (Date.parse(quote.validUntil) - Date.parse(quote.issuedOn)) / 86_400_000;
    expect(days).toBe(30);
  });

  it.each([{ quoteValidityDays: 0 }, { quoteValidityDays: 91 }, { quoteValidityDays: 1.5 }])(
    'отклоняет срок %o',
    async (patch) => {
      expect((await a.patch('/company').send(patch)).status).toBe(400);
    },
  );

  it('менеджер не меняет настройки, но меняет своё имя', async () => {
    expect((await manager.patch('/company').send({ quoteValidityDays: 7 })).status).toBe(403);
    const res = await manager.patch('/me').send({ fullName: 'Новое Имя' });
    expect(res.body.user.fullName).toBe('Новое Имя');
    expect((await manager.get('/me')).body.user.fullName).toBe('Новое Имя');
    expect((await manager.patch('/me').send({ fullName: 'x' })).status).toBe(400);
    expect((await manager.patch('/me').send({ email: 'a@b.test' })).status).toBe(400);
  });
});
