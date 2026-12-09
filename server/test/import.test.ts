import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseCsv } from '../src/modules/products/csv.js';
import { STARTER } from '../src/modules/products/starter.js';
import { addMember, post, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;
let manager: Awaited<ReturnType<Awaited<ReturnType<typeof addMember>>['session']>>;

beforeAll(async () => {
  a = await registerCompany(app, 'Импорт A');
  b = await registerCompany(app, 'Импорт B');
  manager = await (await addMember(app, a, 'manager')).session();
});

const send = (client: Pick<Client, 'post'>, csv: string, apply = false) =>
  client
    .post(`/products/import${apply ? '?apply=1' : ''}`)
    .set('Content-Type', 'text/csv')
    .send(csv);

const HEADER = 'Название;Артикул;Категория;Единица;Цена;Площадь упаковки;Запас;Наличие\r\n';

describe('разбор CSV', () => {
  it('понимает кавычки, переводы строк в ячейках, BOM и разные разделители', () => {
    expect(parseCsv('﻿a;b\r\n"x;y";"он сказал ""да"""\r\n"много\nстрок";2\r\n')).toEqual([
      ['a', 'b'],
      ['x;y', 'он сказал "да"'],
      ['много\nстрок', '2'],
    ]);
    expect(parseCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(() => parseCsv('a;"b')).toThrow();
  });
});

describe('импорт товаров из CSV', () => {
  it('сначала показывает отчёт, потом создаёт; повторный файл обновляет по артикулу', async () => {
    const csv =
      HEADER +
      'Дуб натуральный;IMP-1;Ламинат;Упаковка;13 200,50;2,4;10;В наличии\r\n' +
      'Паркет дуб;IMP-2;Паркет;м²;24500;;12;Под заказ\r\n';

    const preview = await send(a, csv);
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ applied: false, created: 2, updated: 0, failed: 0 });
    expect((await a.get('/products?query=IMP-').expect(200)).body.items).toHaveLength(0);

    const done = await send(a, csv, true);
    expect(done.body).toMatchObject({ applied: true, created: 2, failed: 0 });
    const list = (await a.get('/products?query=IMP-&sort=name').expect(200)).body.items;
    const oak = list.find((p: { sku: string }) => p.sku === 'IMP-1');
    expect(oak).toMatchObject({
      name: 'Дуб натуральный',
      category: 'laminate',
      priceMinor: 1_320_050,
      saleUnit: 'pack',
      packAreaM2: 2.4,
      defaultWastePercent: 10,
      availability: 'in_stock',
    });
    expect(list.find((p: { sku: string }) => p.sku === 'IMP-2')).toMatchObject({
      saleUnit: 'm2',
      availability: 'on_order',
    });

    // Повтор: товары совпали по артикулу, меняется только заполненное.
    const again = await send(a, 'Название;Артикул;Цена\r\n;IMP-1;14000\r\n', true);
    expect(again.body).toMatchObject({ applied: true, created: 0, updated: 1, failed: 0 });
    const updated = (await a.get('/products?query=IMP-1').expect(200)).body.items[0];
    expect(updated).toMatchObject({
      name: 'Дуб натуральный',
      priceMinor: 1_400_000,
      packAreaM2: 2.4,
    });
  });

  it('при любой ошибке ничего не создаёт и называет строки и причины', async () => {
    const csv =
      HEADER +
      'Хороший;BAD-1;Ламинат;Упаковка;1000;2,4;10;\r\n' +
      'Плохая цена;BAD-2;Ламинат;Упаковка;много;2,4;10;\r\n' +
      'Без категории;BAD-3;Диван;Упаковка;1000;2,4;10;\r\n' +
      'Повтор;BAD-1;Ламинат;Упаковка;1000;2,4;10;\r\n' +
      'Упаковка без площади;BAD-4;Ламинат;Упаковка;1000;;10;\r\n';
    const res = await send(a, csv, true);
    expect(res.status).toBe(200);
    expect(res.body.applied).toBe(false);
    expect(res.body.failed).toBe(4);
    const errors = Object.fromEntries(
      res.body.rows.map((r: { line: number; errors: string[] }) => [r.line, r.errors.join(' ')]),
    );
    expect(errors[2]).toBe('');
    expect(errors[3]).toContain('Цена');
    expect(errors[4]).toContain('Категория');
    expect(errors[5]).toContain('повторяется');
    expect(errors[6]).toBeTruthy();
    expect((await a.get('/products?query=BAD-').expect(200)).body.items).toHaveLength(0);
  });

  it('требует колонки «Название» и «Цена», отвергает пустой и слишком большой файл', async () => {
    expect((await send(a, 'Артикул\r\nX\r\n')).body.error.code).toBe('IMPORT_INVALID');
    expect((await send(a, '')).status).toBeGreaterThanOrEqual(400);
    const many = HEADER + 'Т;;Ламинат;Упаковка;1000;2,4;10;\r\n'.repeat(1001);
    expect((await send(a, many)).status).toBe(422);
  });

  it('импорт недоступен менеджеру, чужой компании и без входа', async () => {
    const csv = HEADER + 'Дуб;PERM-1;Ламинат;Упаковка;1000;2,4;10;\r\n';
    expect((await send(manager, csv, true)).status).toBe(403);
    expect((await post(app, '/products/import').send(csv)).status).toBe(401);
    expect((await send(b, csv, true)).body).toMatchObject({ applied: true, created: 1 });
    // У компании A товара нет: артикулы изолированы по компании.
    expect((await a.get('/products?query=PERM-1').expect(200)).body.items).toHaveLength(0);
  });

  it('отдаёт образец файла, который сам проходит импорт', async () => {
    const res = await a.get('/products/import/template').expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const check = await send(a, res.text);
    expect(check.body).toMatchObject({ failed: 0, created: 2 });
  });
});

describe('стартовый каталог', () => {
  it('добавляет типовые позиции с текстурами и не дублирует при повторе', async () => {
    const first = await b.post('/products/starter').expect(200);
    expect(first.body).toEqual({ created: STARTER.length, skipped: 0 });
    const list = (await b.get('/products?query=START-&limit=100').expect(200)).body;
    expect(list.pageInfo.total).toBe(STARTER.length);
    expect(list.items.every((p: { texture: unknown }) => p.texture !== null)).toBe(true);
    expect(list.items.every((p: { brand: unknown }) => p.brand === null)).toBe(true);

    const second = await b.post('/products/starter').expect(200);
    expect(second.body).toEqual({ created: 0, skipped: STARTER.length });
  });

  it('недоступен менеджеру', async () => {
    expect((await manager.post('/products/starter')).status).toBe(403);
  });
});
