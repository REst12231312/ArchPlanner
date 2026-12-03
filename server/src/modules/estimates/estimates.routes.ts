import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import { paginationSchema } from '../../shared/validation.js';
import type { Sessions } from '../auth/session.js';
import { estimateSchema, estimatesService } from './estimates.service.js';

export const estimatesRouter = (db: Db, sessions: Sessions) => {
  const router = Router();
  const manage: RequestHandler[] = [requireAuth(sessions), requirePermission('projects:manage')];

  router.post('/projects/:id/estimates/preview', ...manage, async (req, res) => {
    const input = estimateSchema.parse(req.body);
    res.json({ preview: await estimatesService(db, getAuth(req)).preview(req.params.id, input) });
  });

  router.post('/projects/:id/estimates', ...manage, async (req, res) => {
    const input = estimateSchema.parse(req.body);
    const estimate = await estimatesService(db, getAuth(req)).create(req.params.id, input);
    res.status(201).json({ estimate });
  });

  router.get('/projects/:id/estimates', ...manage, async (req, res) => {
    const query = paginationSchema.parse(req.query);
    res.json(await estimatesService(db, getAuth(req)).list(req.params.id, query));
  });

  router.get('/estimates/:id', ...manage, async (req, res) => {
    res.json({ estimate: await estimatesService(db, getAuth(req)).get(req.params.id) });
  });

  return router;
};
