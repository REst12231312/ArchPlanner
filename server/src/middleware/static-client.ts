import { join, resolve } from 'node:path';
import express, { Router } from 'express';

/** Отдаёт собранный интерфейс тем же процессом: один origin для API и UI. */
export const staticClient = (directory: string) => {
  const root = resolve(directory);
  const router = Router();
  router.use(
    express.static(root, {
      index: false,
      setHeaders: (res, path) => {
        // Файлы в assets содержат хеш в имени и не меняются.
        if (path.startsWith(join(root, 'assets'))) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  router.use((req, res, next) => {
    const isPage = req.method === 'GET' && !req.path.startsWith('/api/') && req.accepts('html');
    // Запрос несуществующего файла не должен получать index.html.
    if (!isPage || req.path.startsWith('/assets/')) return next();
    res.sendFile(join(root, 'index.html'), { cacheControl: false });
  });
  return router;
};
