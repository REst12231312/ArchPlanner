import type { Db } from '../../shared/db.js';
import type { AuthContext } from '../auth/session.js';
import { quoteNumber } from '../quotes/quotes.service.js';

const FEED = 8;

/** Сводка для главной. Архивные проекты не учитываются. */
export const dashboard = async (db: Db, auth: AuthContext) => {
  const { companyId } = auth;
  const live = { companyId, archivedAt: null };
  const select = { id: true, name: true } as const;

  const [statuses, offers, projects, estimates, quotes] = await Promise.all([
    db.project.groupBy({ by: ['status'], where: live, _count: { _all: true } }),
    // По каждому проекту берётся только последнее предложение: перевыпуски не суммируются.
    db.$queryRaw<{ count: bigint; total: bigint | null }[]>`
      SELECT COUNT(*) AS count, SUM(latest."totalMinor")::bigint AS total
      FROM (
        SELECT DISTINCT ON (q."projectId") q."totalMinor"
        FROM "Quote" q
        JOIN "Project" p ON p."id" = q."projectId"
        WHERE q."companyId" = ${companyId}::uuid AND p."archivedAt" IS NULL
        ORDER BY q."projectId", q."number" DESC
      ) latest`,
    db.project.findMany({
      where: live,
      orderBy: { createdAt: 'desc' },
      take: FEED,
      select: { ...select, createdAt: true },
    }),
    db.estimate.findMany({
      where: { project: live },
      orderBy: { createdAt: 'desc' },
      take: FEED,
      select: {
        createdAt: true,
        version: true,
        author: { select: { fullName: true } },
        project: { select },
      },
    }),
    db.quote.findMany({
      where: { companyId, project: { archivedAt: null } },
      orderBy: { createdAt: 'desc' },
      take: FEED,
      select: {
        createdAt: true,
        number: true,
        author: { select: { fullName: true } },
        project: { select },
      },
    }),
  ]);

  const count = (...names: string[]) =>
    statuses.filter((s) => names.includes(s.status)).reduce((sum, s) => sum + s._count._all, 0);
  const total = statuses.reduce((sum, s) => sum + s._count._all, 0);

  const activity = [
    ...projects.map((p) => ({
      type: 'project' as const,
      at: p.createdAt,
      projectId: p.id,
      projectName: p.name,
      detail: null,
      by: null,
    })),
    ...estimates.map((e) => ({
      type: 'estimate' as const,
      at: e.createdAt,
      projectId: e.project.id,
      projectName: e.project.name,
      detail: String(e.version),
      by: e.author.fullName,
    })),
    ...quotes.map((q) => ({
      type: 'quote' as const,
      at: q.createdAt,
      projectId: q.project.id,
      projectName: q.project.name,
      detail: quoteNumber(q.number),
      by: q.author.fullName,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, FEED);

  return {
    projects: {
      total,
      active: total - count('WON', 'LOST'),
      won: count('WON'),
      byStatus: Object.fromEntries(statuses.map((s) => [s.status.toLowerCase(), s._count._all])),
    },
    offers: {
      count: Number(offers[0]?.count ?? 0),
      totalMinor: Number(offers[0]?.total ?? 0),
    },
    activity,
  };
};
