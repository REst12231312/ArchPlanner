import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import { listQuerySchema, paginationSchema } from '../../shared/validation.js';
import type { Sessions } from '../auth/session.js';
import type { Storage } from '../files/storage.js';
import { createQuoteSchema, quotesService } from './quotes.service.js';

export const quotesRouter = (db: Db, sessions: Sessions, storage: Storage) => {
  const router = Router();
  const manage: RequestHandler[] = [requireAuth(sessions), requirePermission('projects:manage')];

  router.post('/projects/:id/quotes/preview', ...manage, async (req, res) => {
    const input = createQuoteSchema.parse(req.body);
    res.json(await quotesService(db, storage, getAuth(req)).preview(req.params.id, input));
  });

  router.get('/quotes', ...manage, async (req, res) => {
    const query = listQuerySchema.parse(req.query);
    res.json(await quotesService(db, storage, getAuth(req)).listAll(query));
  });

  router.post('/projects/:id/quotes', ...manage, async (req, res) => {
    const input = createQuoteSchema.parse(req.body);
    const quote = await quotesService(db, storage, getAuth(req)).create(req.params.id, input);
    res.status(201).json({ quote });
  });

  router.get('/projects/:id/quotes', ...manage, async (req, res) => {
    const query = paginationSchema.parse(req.query);
    res.json(await quotesService(db, storage, getAuth(req)).list(req.params.id, query));
  });

  router.get('/quotes/:id', ...manage, async (req, res) => {
    res.json({ quote: await quotesService(db, storage, getAuth(req)).get(req.params.id) });
  });

  router.get('/quotes/:id/pdf', ...manage, async (req, res) => {
    const file = await quotesService(db, storage, getAuth(req)).download(req.params.id);
    // Старые программы читают ASCII-имя, современные — имя в UTF-8.
    const name = encodeURIComponent(`${file.number}.pdf`);
    const ascii = `${file.number.replace('КП', 'KP')}.pdf`;
    res.set('Content-Disposition', `attachment; filename="${ascii}"; filename*=UTF-8''${name}`);
    res.type('application/pdf').send(file.data);
  });

  return router;
};
