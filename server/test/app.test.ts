import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { post, setupApp } from './helpers.js';

describe('API baseline', () => {
  const { app, db } = setupApp();
  afterAll(() => db.$disconnect());

  it('GET /api/v1/health → 200', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('неизвестный маршрут → 404 в едином формате', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', details: null });
  });

  it('битый JSON → 400 без stack trace', async () => {
    const res = await post(app, '/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(JSON.stringify(res.body)).not.toContain('at ');
  });
});
