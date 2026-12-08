import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import { paginationSchema } from '../../shared/validation.js';
import type { Sessions } from '../auth/session.js';
import {
  createMemberSchema,
  membersService,
  resetPasswordSchema,
  updateMemberSchema,
} from './members.service.js';

export const membersRouter = (db: Db, sessions: Sessions) => {
  const router = Router();
  const authenticated = requireAuth(sessions);
  const read: RequestHandler[] = [authenticated, requirePermission('members:read')];
  const manage: RequestHandler[] = [authenticated, requirePermission('members:manage')];

  router.get('/members', ...read, async (req, res) => {
    res.json(await membersService(db, getAuth(req)).list(paginationSchema.parse(req.query)));
  });

  router.post('/members', ...manage, async (req, res) => {
    const input = createMemberSchema.parse(req.body);
    res.status(201).json({ member: await membersService(db, getAuth(req)).create(input) });
  });

  router.post('/members/:id/password', ...manage, async (req, res) => {
    const { password } = resetPasswordSchema.parse(req.body);
    await membersService(db, getAuth(req)).resetPassword(String(req.params.id), password);
    res.status(204).end();
  });

  router.patch('/members/:id', ...manage, async (req, res) => {
    const input = updateMemberSchema.parse(req.body);
    const member = await membersService(db, getAuth(req)).update(String(req.params.id), input);
    res.json({ member });
  });

  return router;
};
