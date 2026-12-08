import { pilotMetrics } from '../modules/metrics/pilot-metrics.js';
import { createDb } from '../shared/db.js';
import { loadEnv } from '../shared/env.js';

// Необязательный аргумент — дата начала периода, ГГГГ-ММ-ДД.
const since = new Date(process.argv[2] ?? '1970-01-01');
if (Number.isNaN(since.getTime())) {
  console.error('Использование: pilot-metrics [ГГГГ-ММ-ДД]');
  process.exit(1);
}

const db = createDb(loadEnv().DATABASE_URL);
const companies = await db.company.findMany({ orderBy: { createdAt: 'asc' } });
for (const company of companies) {
  console.log(`\n${company.name}`);
  console.table(await pilotMetrics(db, company.id, since));
}
await db.$disconnect();
