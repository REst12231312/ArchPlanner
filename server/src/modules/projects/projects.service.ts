import { isDeepStrictEqual } from 'node:util';
import type { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { notFound, parseId } from '../../shared/ids.js';
import { searchTerm, toSearchText } from '../../shared/validation.js';
import type { AuthContext } from '../auth/session.js';
import { toDto as toProductDto } from '../products/products.service.js';
import {
  type Design,
  type saveDesignSchema,
  storedDesign,
  variantsOf,
  wallColorOf,
} from './design.js';
import { toSummary, withSummary } from './summary.js';
import type {
  createProjectSchema,
  createRoomSchema,
  projectQuerySchema,
  ProjectStatus,
  updateProjectSchema,
  updateRoomSchema,
} from './projects.schema.js';

const noProject = 'Проект не найден';
const noRoom = 'Комната не найдена';

const toDbStatus = (s: ProjectStatus) => s.toUpperCase() as Uppercase<ProjectStatus>;

const SORT = {
  updated: { updatedAt: 'desc' },
  created: { createdAt: 'desc' },
  name: { searchText: 'asc' },
} as const;

const withRelations = {
  customer: { select: { id: true, name: true, archivedAt: true } },
  owner: { select: { userId: true, user: { select: { fullName: true } } } },
} satisfies Prisma.ProjectInclude;

type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof withRelations }>;

const toProject = (p: ProjectRow) => ({
  id: p.id,
  name: p.name,
  status: p.status.toLowerCase() as ProjectStatus,
  version: p.version,
  customer: { id: p.customer.id, name: p.customer.name },
  owner: { userId: p.owner.userId, fullName: p.owner.user.fullName },
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  archivedAt: p.archivedAt,
});

const withMaterials = {
  materials: { where: { surfaceType: 'FLOOR' }, include: { product: true } },
} satisfies Prisma.RoomInclude;

type RoomRow = Prisma.RoomGetPayload<{ include: typeof withMaterials }>;

const meters = (value: { toString(): string }) => Number(value.toString());

/** designJson собирается из колонок и таблиц: у каждого значения один источник истины. */
const toDesign = (r: RoomRow): Design => {
  const floor = r.materials[0];
  return {
    schemaVersion: 1,
    units: 'm',
    room: { length: meters(r.lengthM), width: meters(r.widthM), height: meters(r.heightM) },
    floor: floor
      ? {
          productId: floor.productId,
          textureScale: [meters(floor.textureScaleX), meters(floor.textureScaleY)],
          rotationDeg: floor.rotationDeg,
        }
      : null,
    walls: { color: wallColorOf(r.designJson) },
    variants: variantsOf(r.designJson),
  };
};

const toRoom = (r: RoomRow) => ({
  id: r.id,
  projectId: r.projectId,
  name: r.name,
  lengthM: meters(r.lengthM),
  widthM: meters(r.widthM),
  heightM: meters(r.heightM),
  designJson: toDesign(r),
  // Товар отдаётся и после архивации: сохранённая комната должна выглядеть как раньше.
  floorProduct: r.materials[0] ? toProductDto(r.materials[0].product) : null,
  version: r.version,
  updatedAt: r.updatedAt,
});

const versionConflict = (currentVersion: number) =>
  new AppError(409, 'VERSION_CONFLICT', 'Данные уже изменил кто-то другой', { currentVersion });

const projectArchived = () =>
  new AppError(422, 'PROJECT_ARCHIVED', 'Проект в архиве: сначала восстановите его');

const ruleViolation = (code: string, message: string, path: string) =>
  new AppError(422, code, message, [{ path, message }]);

export const projectsService = (db: Db, auth: AuthContext) => {
  const { companyId } = auth;

  const find = async (tx: Prisma.TransactionClient, rawId: unknown) => {
    const id = parseId(rawId, noProject);
    const project = await tx.project.findFirst({
      where: { id, companyId },
      include: withRelations,
    });
    if (!project) throw notFound(noProject);
    return project;
  };

  /** Ответственный — активный сотрудник той же компании. Назначать другого могут owner и admin. */
  const assertOwner = async (tx: Prisma.TransactionClient, userId: string) => {
    if (userId !== auth.userId && auth.role === 'manager') {
      throw new AppError(403, 'FORBIDDEN', 'Менеджер не может назначать другого ответственного');
    }
    const member = await tx.companyMember.findFirst({
      where: { companyId, userId, status: 'ACTIVE' },
    });
    if (!member) throw ruleViolation('INVALID_OWNER', 'Сотрудник не найден', 'ownerUserId');
  };

  return {
    async list(q: z.infer<typeof projectQuerySchema>) {
      const where: Prisma.ProjectWhereInput = {
        companyId,
        archivedAt: q.archived === 'true' ? { not: null } : null,
        ...(q.customerId && { customerId: q.customerId }),
        ...(q.status === 'open' && { status: { notIn: ['WON', 'LOST'] } }),
        ...(q.status !== 'open' && q.status !== 'all' && { status: toDbStatus(q.status) }),
        ...(q.query && {
          OR: [
            { searchText: { contains: searchTerm(q.query) } },
            { customer: { searchText: { contains: searchTerm(q.query) } } },
          ],
        }),
      };
      const [rows, total] = await db.$transaction([
        db.project.findMany({
          where,
          include: { ...withRelations, ...withSummary },
          orderBy: [SORT[q.sort], { id: 'asc' }],
          skip: (q.page - 1) * q.limit,
          take: q.limit,
        }),
        db.project.count({ where }),
      ]);
      return {
        items: rows.map((row) => ({ ...toProject(row), summary: toSummary(row) })),
        pageInfo: { page: q.page, limit: q.limit, total },
      };
    },

    async get(rawId: unknown) {
      const project = await find(db, rawId);
      const rooms = await db.room.findMany({
        where: { projectId: project.id, project: { companyId } },
        include: withMaterials,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      return { project: toProject(project), rooms: rooms.map(toRoom) };
    },

    async create(input: z.infer<typeof createProjectSchema>) {
      return db.$transaction(async (tx) => {
        const customer = await tx.customer.findFirst({
          where: { id: input.customerId, companyId, archivedAt: null },
        });
        if (!customer) {
          throw ruleViolation('INVALID_CUSTOMER', 'Клиент не найден или в архиве', 'customerId');
        }
        const ownerUserId = input.ownerUserId ?? auth.userId;
        await assertOwner(tx, ownerUserId);
        const project = await tx.project.create({
          data: {
            companyId,
            customerId: customer.id,
            ownerUserId,
            name: input.name,
            searchText: toSearchText(input.name),
          },
          include: withRelations,
        });
        return toProject(project);
      });
    },

    /** Копия проекта с комнатой и дизайном. Сметы и предложения — история оригинала. */
    async duplicate(rawId: unknown) {
      return db.$transaction(async (tx) => {
        const source = await find(tx, rawId);
        if (source.customer.archivedAt) {
          throw ruleViolation('INVALID_CUSTOMER', 'Клиент не найден или в архиве', 'customerId');
        }
        const suffix = ' (копия)';
        const name = `${source.name.slice(0, 200 - suffix.length)}${suffix}`;
        const rooms = await tx.room.findMany({
          where: { projectId: source.id },
          include: { materials: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        });
        const project = await tx.project.create({
          data: {
            companyId,
            customerId: source.customerId,
            ownerUserId: auth.userId,
            name,
            searchText: toSearchText(name),
          },
          include: withRelations,
        });
        for (const room of rooms) {
          await tx.room.create({
            data: {
              projectId: project.id,
              name: room.name,
              lengthM: room.lengthM,
              widthM: room.widthM,
              heightM: room.heightM,
              designJson: room.designJson as Prisma.InputJsonObject,
              materials: {
                create: room.materials.map((m) => ({
                  surfaceType: m.surfaceType,
                  productId: m.productId,
                  textureScaleX: m.textureScaleX,
                  textureScaleY: m.textureScaleY,
                  rotationDeg: m.rotationDeg,
                })),
              },
            },
          });
        }
        return toProject(project);
      });
    },

    async update(rawId: unknown, input: z.infer<typeof updateProjectSchema>) {
      return db.$transaction(async (tx) => {
        const current = await find(tx, rawId);
        const { version, name, status, ownerUserId, archived } = input;
        if (ownerUserId && ownerUserId !== current.ownerUserId) await assertOwner(tx, ownerUserId);
        // Условие по версии делает проверку и запись одной атомарной операцией.
        const { count } = await tx.project.updateMany({
          where: { id: current.id, companyId, version },
          data: {
            version: { increment: 1 },
            ...(name && { name, searchText: toSearchText(name) }),
            ...(status && { status: toDbStatus(status) }),
            ...(ownerUserId && { ownerUserId }),
            ...(archived !== undefined && {
              archivedAt: archived ? (current.archivedAt ?? new Date()) : null,
            }),
          },
        });
        if (count !== 1) throw versionConflict((await find(tx, current.id)).version);
        return toProject(await find(tx, current.id));
      });
    },

    async createRoom(rawProjectId: unknown, input: z.infer<typeof createRoomSchema>) {
      return db.$transaction(async (tx) => {
        const project = await find(tx, rawProjectId);
        if (project.archivedAt) throw projectArchived();
        const room = await tx.room.create({
          data: { ...input, projectId: project.id, designJson: storedDesign() },
          include: withMaterials,
        });
        await tx.project.update({ where: { id: project.id }, data: { updatedAt: new Date() } });
        return toRoom(room);
      });
    },

    /**
     * Атомарно сохраняет геометрию, материал пола и настройки сцены. Повтор уже сохранённого
     * состояния (например, после обрыва связи) ничего не меняет и не считается конфликтом.
     */
    async saveDesign(rawId: unknown, input: z.infer<typeof saveDesignSchema>) {
      const id = parseId(rawId, noRoom);
      return db.$transaction(async (tx) => {
        const scope = { id, project: { companyId } };
        const room = await tx.room.findFirst({
          where: scope,
          include: { ...withMaterials, project: true },
        });
        if (!room) throw notFound(noRoom);
        if (room.project.archivedAt) throw projectArchived();

        const design = input.designJson;
        const name = input.name ?? room.name;
        const current = toDesign(room);
        if (name === room.name && isDeepStrictEqual(current, design)) return toRoom(room);

        const { floor } = design;
        // Архивный товар можно оставить на полу или в вариантах, но нельзя выбрать заново.
        const known = new Set([current.floor?.productId, ...current.variants]);
        const added = [...new Set([floor?.productId, ...design.variants])].filter(
          (productId): productId is string => Boolean(productId) && !known.has(productId),
        );
        if (added.length > 0) {
          const found = await tx.product.count({
            where: { id: { in: added }, companyId, active: true },
          });
          if (found !== added.length) {
            throw ruleViolation('INVALID_PRODUCT', 'Товар не найден или в архиве', 'floor');
          }
        }

        const { count } = await tx.room.updateMany({
          where: { ...scope, version: input.version },
          data: {
            version: { increment: 1 },
            name,
            lengthM: design.room.length,
            widthM: design.room.width,
            heightM: design.room.height,
            designJson: storedDesign(design.walls.color, design.variants),
          },
        });
        if (count !== 1) {
          throw versionConflict((await tx.room.findFirstOrThrow({ where: scope })).version);
        }

        const key = { roomId: id, surfaceType: 'FLOOR' as const };
        if (floor) {
          const values = {
            productId: floor.productId,
            textureScaleX: floor.textureScale[0],
            textureScaleY: floor.textureScale[1],
            rotationDeg: floor.rotationDeg,
          };
          await tx.materialAssignment.upsert({
            where: { roomId_surfaceType: key },
            create: { ...key, ...values },
            update: values,
          });
        } else {
          await tx.materialAssignment.deleteMany({ where: key });
        }
        await tx.project.update({ where: { id: room.projectId }, data: { updatedAt: new Date() } });
        return toRoom(await tx.room.findFirstOrThrow({ where: scope, include: withMaterials }));
      });
    },

    async updateRoom(rawId: unknown, input: z.infer<typeof updateRoomSchema>) {
      const id = parseId(rawId, noRoom);
      return db.$transaction(async (tx) => {
        const scope = { id, project: { companyId } };
        const room = await tx.room.findFirst({ where: scope, include: { project: true } });
        if (!room) throw notFound(noRoom);
        if (room.project.archivedAt) throw projectArchived();
        const { version, name, lengthM, widthM, heightM } = input;
        const { count } = await tx.room.updateMany({
          where: { ...scope, version },
          data: {
            version: { increment: 1 },
            ...(name !== undefined && { name }),
            ...(lengthM !== undefined && { lengthM }),
            ...(widthM !== undefined && { widthM }),
            ...(heightM !== undefined && { heightM }),
          },
        });
        const fresh = await tx.room.findFirstOrThrow({ where: scope, include: withMaterials });
        if (count !== 1) throw versionConflict(fresh.version);
        await tx.project.update({ where: { id: room.projectId }, data: { updatedAt: new Date() } });
        return toRoom(fresh);
      });
    },
  };
};
