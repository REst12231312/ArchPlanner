import express, { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import { can } from '../auth/rbac.js';
import type { Sessions } from '../auth/session.js';
import { filesService } from './files.service.js';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES } from './image.js';
import type { Storage } from './storage.js';

const uploadQuery = z.object({ purpose: z.enum(['image', 'texture', 'logo']) });
const readQuery = z.object({ variant: z.enum(['original', 'thumb']).default('original') });

export const filesRouter = (db: Db, sessions: Sessions, storage: Storage) => {
  const router = Router();
  const authenticated = requireAuth(sessions);
  // Тело читается только после проверки сессии и прав.
  const upload: RequestHandler[] = [
    authenticated,
    requirePermission('catalog:manage'),
    express.raw({ type: ACCEPTED_TYPES, limit: MAX_UPLOAD_BYTES }),
  ];
  const view: RequestHandler[] = [authenticated, requirePermission('catalog:read')];

  router.post('/files', ...upload, async (req, res) => {
    const { purpose } = uploadQuery.parse(req.query);
    // Логотип — настройка компании, его меняет только владелец.
    if (purpose === 'logo' && !can(getAuth(req).role, 'company:manage')) {
      throw new AppError(403, 'FORBIDDEN', 'Недостаточно прав');
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new AppError(422, 'INVALID_IMAGE', 'Нужно изображение JPEG, PNG или WebP');
    }
    const file = await filesService(db, storage, getAuth(req)).upload(req.body, purpose);
    res.status(201).json({ file });
  });

  router.get('/files/:id', ...view, async (req, res) => {
    const { variant } = readQuery.parse(req.query);
    const file = await filesService(db, storage, getAuth(req)).read(req.params.id, variant);
    // Содержимое файла по ID не меняется; кешировать может только браузер пользователя.
    res.set('Cache-Control', 'private, max-age=86400');
    res.type(file.mimeType).send(file.data);
  });

  return router;
};
