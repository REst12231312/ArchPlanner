import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { DEMO_PASSWORD, seedDemo } from '../scripts/demo-data.js';
import { createLocalStorage } from '../src/modules/files/storage.js';
import { loginAs, setupApp, uniqueEmail } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

describe('демо-данные', () => {
  it('создают магазин, в котором сразу можно посчитать смету и выпустить PDF', async () => {
    const storage = createLocalStorage(join(tmpdir(), 'archplanner-demo', randomUUID()));
    const email = uniqueEmail();

    expect(await seedDemo(db, storage, email)).toBe(true);
    expect(await seedDemo(db, storage, email)).toBe(false);

    const demo = await loginAs(app, email, DEMO_PASSWORD);
    expect((await demo.get('/products')).body.pageInfo.total).toBe(12);
    const projectId = (await demo.get('/projects')).body.items[0].id;
    const { rooms } = (await demo.get(`/projects/${projectId}`)).body;
    const estimate = await demo
      .post(`/projects/${projectId}/estimates`)
      .send({ roomId: rooms[0].id, productId: rooms[0].floorProduct.id });
    expect(estimate.body.estimate.totalMinor).toBe(13_200_000);
    const quote = await demo
      .post(`/projects/${projectId}/quotes`)
      .send({ estimateId: estimate.body.estimate.id });
    expect(quote.status).toBe(201);
  });
});
