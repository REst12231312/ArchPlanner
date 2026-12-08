import type { Db } from '../../shared/db.js';

const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  return Math.round(value * 10) / 10;
};

const minutes = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 60_000;
const day = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(date);

/**
 * Метрики пилота (ТЗ, раздел 14) по одной компании. Только счётчики и длительности, без имён и
 * контактов. Время считается по меткам в системе и включает перерывы менеджера.
 */
export const pilotMetrics = async (db: Db, companyId: string, since: Date) => {
  const projects = await db.project.findMany({
    where: { companyId, createdAt: { gte: since } },
    select: {
      createdAt: true,
      estimates: { select: { createdAt: true, createdBy: true }, orderBy: { createdAt: 'asc' } },
      quotes: { select: { createdAt: true, createdBy: true }, orderBy: { createdAt: 'asc' } },
    },
  });

  const toEstimate: number[] = [];
  const toQuote: number[] = [];
  const activeDays = new Map<string, Set<string>>();
  for (const project of projects) {
    const estimate = project.estimates[0];
    const quote = project.quotes[0];
    if (estimate) toEstimate.push(minutes(project.createdAt, estimate.createdAt));
    if (estimate && quote) toQuote.push(minutes(estimate.createdAt, quote.createdAt));
    for (const action of [...project.estimates, ...project.quotes]) {
      const days = activeDays.get(action.createdBy) ?? new Set<string>();
      days.add(day(action.createdAt));
      activeDays.set(action.createdBy, days);
    }
  }

  const withQuote = projects.filter((p) => p.quotes.length > 0).length;
  const estimates = projects.reduce((sum, p) => sum + p.estimates.length, 0);
  return {
    projects: projects.length,
    projectsWithEstimate: toEstimate.length,
    projectsWithQuote: withQuote,
    quoteShare: projects.length ? Math.round((withQuote / projects.length) * 100) / 100 : null,
    medianMinutesToEstimate: median(toEstimate),
    medianMinutesEstimateToQuote: median(toQuote),
    /** Повторные сметы — косвенный признак перерасчётов. */
    extraEstimates: estimates - toEstimate.length,
    activeUsers: activeDays.size,
    returningUsers: [...activeDays.values()].filter((days) => days.size > 1).length,
  };
};
