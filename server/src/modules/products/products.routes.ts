import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import type { Sessions } from '../auth/session.js';
import { createProductSchema, productQuerySchema, updateProductSchema } from './products.schema.js';
import { productsService } from './products.service.js';

export const productsRouter = (db: Db, sessions: Sessions) => {
  const router = Router();
  const authenticated = requireAuth(sessions);
  const read: RequestHandler[] = [authenticated, requirePermission('catalog:read')];
  const manage: RequestHandler[] = [authenticated, requirePermission('catalog:manage')];

  router.get('/products', ...read, async (req, res) => {
    res.json(await productsService(db, getAuth(req)).list(productQuerySchema.parse(req.query)));
  });

  router.get('/products/brands', ...read, async (req, res) => {
    res.json({ items: await productsService(db, getAuth(req)).brands() });
  });

  router.get('/products/:id', ...read, async (req, res) => {
    res.json({ product: await productsService(db, getAuth(req)).get(req.params.id) });
  });

  router.post('/products', ...manage, async (req, res) => {
    const input = createProductSchema.parse(req.body);
    res.status(201).json({ product: await productsService(db, getAuth(req)).create(input) });
  });

  router.patch('/products/:id', ...manage, async (req, res) => {
    const patch = updateProductSchema.parse(req.body);
    res.json({ product: await productsService(db, getAuth(req)).update(req.params.id, patch) });
  });

  return router;
};
