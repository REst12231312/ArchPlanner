import { Router } from 'express';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { errorFields, log } from '../../shared/log.js';

export const healthRouter = (db: Db) => {
  const router = Router();

  // Процесс жив.
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Готов обслуживать запросы: этот адрес опрашивает мониторинг.
  router.get('/health/ready', async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`;
    } catch (error) {
      log('error', 'database_unavailable', errorFields(error));
      throw new AppError(503, 'UNAVAILABLE', 'База данных недоступна');
    }
    res.json({ status: 'ok' });
  });

  return router;
};
