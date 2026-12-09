import express, { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import type { Storage } from '../files/storage.js';
import type { Sessions } from '../auth/session.js';
import { importProducts } from './import.js';
import { addStarterCatalog } from './starter.js';
import { TEMPLATE_CSV } from './csv.js';
import { createProductSchema, productQuerySchema, updateProductSchema } from './products.schema.js';
import { productsService } from './products.service.js';

export const productsRouter = (db: Db, sessions: Sessions, storage: Storage) => {
  const router = Router();
  const authenticated = requireAuth(sessions);
  const read: RequestHandler[] = [authenticated, requirePermission('catalog:read')];
  const manage: RequestHandler[] = [authenticated, requirePermission('catalog:manage')];

  router.get('/products/import/template', ...read, (_req, res) => {
    res.type('text/csv; charset=utf-8').send(TEMPLATE_CSV);
  });

  // Тело читается только после проверки сессии и прав.
  router.post(
    '/products/import',
    ...manage,
    express.text({ type: ['text/csv', 'text/plain'], limit: '1mb' }),
    async (req, res) => {
      const csv = typeof req.body === 'string' ? req.body : '';
      const apply = req.query.apply === '1';
      res.json(await importProducts(db, getAuth(req), csv, apply));
    },
  );

  router.post('/products/starter', ...manage, async (req, res) => {
    res.json(await addStarterCatalog(db, storage, getAuth(req)));
  });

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
