import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import { listQuerySchema } from '../../shared/validation.js';
import type { Sessions } from '../auth/session.js';
import {
  createCustomerSchema,
  customersService,
  updateCustomerSchema,
} from './customers.service.js';

export const customersRouter = (db: Db, sessions: Sessions) => {
  const router = Router();
  const manage: RequestHandler[] = [requireAuth(sessions), requirePermission('customers:manage')];

  router.get('/customers', ...manage, async (req, res) => {
    res.json(await customersService(db, getAuth(req)).list(listQuerySchema.parse(req.query)));
  });

  router.get('/customers/:id', ...manage, async (req, res) => {
    res.json({ customer: await customersService(db, getAuth(req)).get(req.params.id) });
  });

  router.post('/customers', ...manage, async (req, res) => {
    const input = createCustomerSchema.parse(req.body);
    res.status(201).json({ customer: await customersService(db, getAuth(req)).create(input) });
  });

  router.patch('/customers/:id', ...manage, async (req, res) => {
    const patch = updateCustomerSchema.parse(req.body);
    res.json({ customer: await customersService(db, getAuth(req)).update(req.params.id, patch) });
  });

  return router;
};
