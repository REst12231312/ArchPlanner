import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROOM_LIMITS as CLIENT_LIMITS } from '../../client/src/shared/roomLimits.js';
import { ROOM_LIMITS } from '../src/modules/projects/projects.schema.js';
import { addMember, registerCompany, setupApp } from './helpers.js';

const { app, db } = setupApp();
afterAll(() => db.$disconnect());

type Client = Awaited<ReturnType<typeof registerCompany>>;
let a: Client;
let b: Client;
let manager: Client;
let customerA: string;
let customerB: string;

const newCustomer = async (client: Client, name = 'Клиент') =>
  (await client.post('/customers').send({ name })).body.customer.id as string;

const newProject = async (client: Client = a, patch: object = {}) =>
  client.post('/projects').send({ customerId: customerA, name: 'Гостиная', ...patch });

const room = (patch: object = {}) => ({
  name: 'Комната',
  lengthM: 5,
  widthM: 4,
  heightM: 2.7,
  ...patch,
});

const newRoom = async () => {
  const projectId = (await newProject()).body.project.id as string;
  const res = await a.post(`/projects/${projectId}/rooms`).send(room());
  return { projectId, id: res.body.room.id as string };
};

beforeAll(async () => {
  a = await registerCompany(app, 'Компания A');
  b = await registerCompany(app, 'Компания B');
  manager = (await (await addMember(app, a, 'manager')).session()) as Client;
  customerA = await newCustomer(a);
  customerB = await newCustomer(b);
});

describe('проекты', () => {
  it('менеджер создаёт проект и становится ответственным', async () => {
    const res = await newProject(manager);
    expect(res.status).toBe(201);
    expect(res.body.project).toMatchObject({ status: 'draft', version: 1 });
    expect(res.body.project.owner.userId).toBe(manager.body.user.id);
  });

  it('менеджер не назначает другого ответственного, владелец — может', async () => {
    const byManager = await newProject(manager, { ownerUserId: a.body.user.id });
    expect(byManager.status).toBe(403);
    const byOwner = await newProject(a, { ownerUserId: manager.body.user.id });
    expect(byOwner.body.project.owner.userId).toBe(manager.body.user.id);
  });

  it('статус меняется с проверкой версии', async () => {
    const { id } = (await newProject()).body.project;
    const first = await a.patch(`/projects/${id}`).send({ version: 1, status: 'proposal_sent' });
    expect(first.body.project).toMatchObject({ status: 'proposal_sent', version: 2 });

    const stale = await a.patch(`/projects/${id}`).send({ version: 1, status: 'lost' });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({
      code: 'VERSION_CONFLICT',
      details: { currentVersion: 2 },
    });
    expect((await a.get(`/projects/${id}`)).body.project.status).toBe('proposal_sent');
  });

  it.each([{ status: 'unknown' }, {}, { name: '' }])('отклоняет изменение %o', async (patch) => {
    const { id } = (await newProject()).body.project;
    expect((await a.patch(`/projects/${id}`).send({ version: 1, ...patch })).status).toBe(400);
  });

  it('нельзя создать проект для архивного клиента', async () => {
    const archived = await newCustomer(a);
    await a.patch(`/customers/${archived}`).send({ archived: true });
    expect((await newProject(a, { customerId: archived })).status).toBe(422);
  });

  it('фильтры: поиск по клиенту, открытые, архив, клиент', async () => {
    const name = `Ержан ${randomUUID()}`;
    const customerId = await newCustomer(a, name);
    const open = (await newProject(a, { customerId })).body.project.id;
    const won = (await newProject(a, { customerId })).body.project.id;
    await a.patch(`/projects/${won}`).send({ version: 1, status: 'won' });

    const ids = async (qs: string) =>
      (await a.get(`/projects?${qs}`)).body.items.map((p: { id: string }) => p.id);

    expect(await ids(`query=${encodeURIComponent(name.toUpperCase())}`)).toHaveLength(2);
    expect(await ids(`customerId=${customerId}&status=open`)).toEqual([open]);
    expect(await ids(`customerId=${customerId}&status=won`)).toEqual([won]);

    await a.patch(`/projects/${open}`).send({ version: 1, archived: true });
    expect(await ids(`customerId=${customerId}`)).toEqual([won]);
    expect(await ids(`customerId=${customerId}&archived=true`)).toEqual([open]);
  });
});

describe('комнаты', () => {
  it('создаёт комнату и восстанавливает её вместе с проектом', async () => {
    const { projectId } = await newRoom();
    const res = await a.get(`/projects/${projectId}`);
    expect(res.body.rooms).toHaveLength(1);
    expect(res.body.rooms[0]).toMatchObject({
      lengthM: 5,
      widthM: 4,
      heightM: 2.7,
      version: 1,
      designJson: { schemaVersion: 1, units: 'm' },
    });
  });

  it('дробные размеры сохраняются без искажений', async () => {
    const { id } = await newRoom();
    const res = await a.patch(`/rooms/${id}`).send({ version: 1, lengthM: 5.125, widthM: 3.3 });
    expect(res.body.room).toMatchObject({ lengthM: 5.125, widthM: 3.3, heightM: 2.7, version: 2 });
  });

  it.each([
    { lengthM: 0 },
    { widthM: -1 },
    { heightM: 100 },
    { lengthM: 1000 },
    { lengthM: '5' },
    { lengthM: null },
    { lengthM: 5.0001 },
  ])('отклоняет %o', async (patch) => {
    const { projectId, id } = await newRoom();
    expect((await a.post(`/projects/${projectId}/rooms`).send(room(patch))).status).toBe(400);
    expect((await a.patch(`/rooms/${id}`).send({ version: 1, ...patch })).status).toBe(400);
  });

  it('изменение без версии отклоняется', async () => {
    const { id } = await newRoom();
    expect((await a.patch(`/rooms/${id}`).send({ lengthM: 6 })).status).toBe(400);
  });

  it('устаревшая версия → 409 и чужие изменения не перезаписываются', async () => {
    const { projectId, id } = await newRoom();
    await a.patch(`/rooms/${id}`).send({ version: 1, lengthM: 6 });
    const stale = await manager.patch(`/rooms/${id}`).send({ version: 1, lengthM: 7 });

    expect(stale.status).toBe(409);
    expect(stale.body.error.details).toEqual({ currentVersion: 2 });
    expect((await a.get(`/projects/${projectId}`)).body.rooms[0].lengthM).toBe(6);
  });

  it('из двух одновременных сохранений проходит только одно', async () => {
    const { id } = await newRoom();
    const results = await Promise.all(
      [6, 7].map((lengthM) => a.patch(`/rooms/${id}`).send({ version: 1, lengthM })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('в архивном проекте комнату изменить нельзя', async () => {
    const { projectId, id } = await newRoom();
    await a.patch(`/projects/${projectId}`).send({ version: 1, archived: true });
    expect((await a.patch(`/rooms/${id}`).send({ version: 1, lengthM: 6 })).status).toBe(422);
    expect((await a.post(`/projects/${projectId}/rooms`).send(room())).status).toBe(422);
  });

  it('пределы размеров в интерфейсе и на сервере совпадают', () => {
    expect(CLIENT_LIMITS).toEqual(ROOM_LIMITS);
  });
});

describe('tenant isolation: проекты и комнаты', () => {
  it('компания B не видит и не изменяет проект и комнату компании A', async () => {
    const { projectId, id } = await newRoom();

    expect((await b.get(`/projects/${projectId}`)).status).toBe(404);
    const patch = await b.patch(`/projects/${projectId}`).send({ version: 1, status: 'lost' });
    expect(patch.status).toBe(404);
    expect((await b.post(`/projects/${projectId}/rooms`).send(room())).status).toBe(404);
    const foreign = await b.patch(`/rooms/${id}`).send({ version: 1, lengthM: 9 });
    const missing = await b.patch(`/rooms/${randomUUID()}`).send({ version: 1, lengthM: 9 });
    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual(missing.body);
    expect((await b.get('/projects')).body.pageInfo.total).toBe(0);
    expect((await a.get(`/projects/${projectId}`)).body.rooms[0].lengthM).toBe(5);
  });

  it('чужие клиент и ответственный не принимаются', async () => {
    expect((await newProject(a, { customerId: customerB })).status).toBe(422);
    expect((await newProject(a, { ownerUserId: b.body.user.id })).status).toBe(422);
    const { id } = (await newProject()).body.project;
    const res = await a.patch(`/projects/${id}`).send({ version: 1, ownerUserId: b.body.user.id });
    expect(res.status).toBe(422);
  });

  it('БД сама не даёт сослаться на клиента другой компании', async () => {
    await expect(
      db.project.create({
        data: {
          companyId: a.body.company.id,
          ownerUserId: a.body.user.id,
          customerId: customerB,
          name: 'x',
          searchText: 'x',
        },
      }),
    ).rejects.toThrow();
  });
});
