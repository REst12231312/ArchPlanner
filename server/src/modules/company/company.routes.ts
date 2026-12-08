import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import type { Sessions } from '../auth/session.js';
import { companyService, updateCompanySchema } from './company.service.js';

export const companyRouter = (db: Db, sessions: Sessions) => {
  const router = Router();
  const authenticated = requireAuth(sessions);
  const manage: RequestHandler[] = [authenticated, requirePermission('company:manage')];

  router.get('/company', authenticated, async (req, res) => {
    res.json({ company: await companyService(db, getAuth(req)).get() });
  });

  router.patch('/company', ...manage, async (req, res) => {
    const patch = updateCompanySchema.parse(req.body);
    res.json({ company: await companyService(db, getAuth(req)).update(patch) });
  });

  return router;
};
