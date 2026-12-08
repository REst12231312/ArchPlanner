import type { Request, RequestHandler } from 'express';
import { can, type Permission } from '../modules/auth/rbac.js';
import type { AuthContext, Sessions } from '../modules/auth/session.js';
import { AppError } from '../shared/errors.js';
import { assertCsrfToken, isSafeMethod } from './csrf.js';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Требуется вход');

export const getAuth = (req: Request): AuthContext => {
  if (!req.auth) throw unauthorized();
  return req.auth;
};

export const requireAuth =
  (sessions: Sessions, options: { allowPendingPassword?: boolean } = {}): RequestHandler =>
  async (req, _res, next) => {
    const auth = await sessions.find(req);
    if (!auth) throw unauthorized();
    if (!isSafeMethod(req.method)) assertCsrfToken(req, auth.csrfToken);
    if (auth.mustChangePassword && !options.allowPendingPassword) {
      throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Сначала смените временный пароль');
    }
    req.auth = auth;
    next();
  };

export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!can(getAuth(req).role, permission)) {
      throw new AppError(403, 'FORBIDDEN', 'Недостаточно прав');
    }
    next();
  };
