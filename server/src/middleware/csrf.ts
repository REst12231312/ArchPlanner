import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { AppError } from '../shared/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const isSafeMethod = (method: string) => SAFE_METHODS.has(method);

/** Изменяющие запросы принимаются только с origin нашего интерфейса. */
export const requireSameOrigin = (allowedOrigin: string): RequestHandler => {
  const allowed = new URL(allowedOrigin).origin;
  return (req, _res, next) => {
    if (isSafeMethod(req.method) || req.get('origin') === allowed) return next();
    next(new AppError(403, 'CSRF_ORIGIN', 'Запрос с недопустимого источника'));
  };
};

export const assertCsrfToken = (req: Request, expected: string) => {
  const actual = Buffer.from(req.get('x-csrf-token') ?? '');
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) {
    throw new AppError(403, 'CSRF_TOKEN', 'Сессия устарела, обновите страницу');
  }
};
