import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { log } from '../shared/log.js';

/**
 * Каждый ответ получает X-Request-Id: по нему жалобу пользователя можно найти в журнале.
 * Тела запросов, cookie и строка запроса не пишутся — там пароли и персональные данные.
 */
export const requestLog =
  (enabled: boolean): RequestHandler =>
  (req, res, next) => {
    const requestId = randomUUID();
    const started = performance.now();
    res.locals.requestId = requestId;
    res.set('X-Request-Id', requestId);
    const { method, path } = req;
    if (enabled) {
      res.on('finish', () => {
        log(res.statusCode >= 500 ? 'error' : 'info', 'request', {
          requestId,
          method,
          path,
          status: res.statusCode,
          ms: Math.round(performance.now() - started),
          userId: req.auth?.userId,
          companyId: req.auth?.companyId,
        });
      });
    }
    next();
  };
