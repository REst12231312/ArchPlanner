import { afterAll, describe, expect, it } from 'vitest';
import { pilotMetrics } from '../src/modules/metrics/pilot-metrics.js';
import { registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

describe('метрики пилота', () => {
  it('считает долю проектов с предложением и время по своей компании', async () => {
    const a = await registerCompany(app, 'Метрики');
    const other = await registerCompany(app, 'Чужая');
    const companyId = a.body.company.id as string;
    const userId = a.body.user.id as string;
    const customerId = (await a.post('/customers').send({ name: 'Клиент' })).body.customer.id;
    const project = async () =>
      (await a.post('/projects').send({ customerId, name: 'Проект' })).body.project.id as string;
    const first = await project();
    await project();
    const roomId = (
      await a
        .post(`/projects/${first}/rooms`)
        .send({ name: 'Зал', lengthM: 5, widthM: 4, heightM: 3 })
    ).body.room.id;
    const created = new Date('2026-12-01T05:00:00Z');
    await db.project.update({ where: { id: first }, data: { createdAt: created } });
    for (const [version, at] of [
      [1, '2026-12-01T05:10:00Z'],
      [2, '2026-12-02T05:00:00Z'],
    ] as const) {
      await db.estimate.create({
        data: {
          projectId: first,
          roomId,
          version,
          inputSnapshotJson: {},
          totalMinor: 1n,
          createdBy: userId,
          createdAt: new Date(at),
        },
      });
    }

    const metrics = await pilotMetrics(db, companyId, new Date('2026-01-01'));

    expect(metrics).toMatchObject({
      projects: 2,
      projectsWithEstimate: 1,
      projectsWithQuote: 0,
      quoteShare: 0,
      medianMinutesToEstimate: 10,
      medianMinutesEstimateToQuote: null,
      extraEstimates: 1,
      activeUsers: 1,
      returningUsers: 1,
    });
    const empty = await pilotMetrics(db, other.body.company.id, new Date('2026-01-01'));
    expect(empty).toMatchObject({ projects: 0, quoteShare: null });
  });
});
