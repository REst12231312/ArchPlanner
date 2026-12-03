import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';

const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }));

const failure = (details: unknown) => ({
  error: { code: 'CODE', message: 'Сообщение', details },
});

afterEach(() => vi.unstubAllGlobals());

describe('разбор ошибок API', () => {
  it('конфликт версии с объектом в details остаётся ApiError', async () => {
    respond(409, failure({ currentVersion: 2 }));
    await expect(api('/rooms/1')).rejects.toMatchObject({ code: 'CODE', status: 409, fields: {} });
  });

  it('список details превращается в ошибки полей', async () => {
    respond(400, failure([{ path: 'name', message: 'Минимум 2 символа' }]));
    await expect(api('/x')).rejects.toMatchObject({ fields: { name: 'Минимум 2 символа' } });
  });

  it('ответ не в формате JSON → понятная ошибка', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 502 }));
    await expect(api('/x')).rejects.toBeInstanceOf(ApiError);
  });
});
