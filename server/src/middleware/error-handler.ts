import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../shared/errors.js';
import { errorFields, log } from '../shared/log.js';

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Ресурс не найден'));
};

const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const details = error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return new AppError(400, 'VALIDATION_ERROR', 'Некорректный запрос', details);
  }
  // Ошибки body-parser несут собственный HTTP-статус.
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 413) return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Слишком большой запрос');
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return new AppError(400, 'BAD_REQUEST', 'Некорректный запрос');
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Внутренняя ошибка сервера');
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const appError = toAppError(error);
  if (appError.code === 'INTERNAL_ERROR') {
    log('error', 'unhandled', { requestId: res.locals.requestId, ...errorFields(error) });
  }
  res.status(appError.status).json({
    error: { code: appError.code, message: appError.message, details: appError.details },
  });
};
