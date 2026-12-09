import { Router, type Request, type Response } from 'express';
import { rateLimit, type Options } from 'express-rate-limit';
import { getAuth, requireAuth } from '../../middleware/auth.js';
import { assertCsrfToken } from '../../middleware/csrf.js';
import type { Db } from '../../shared/db.js';
import { AppError } from '../../shared/errors.js';
import {
  authenticate,
  loginSchema,
  register,
  registerSchema,
  updateProfileSchema,
} from './auth.service.js';
import { changePassword, changePasswordSchema } from './password-change.js';
import type { AuthContext, Sessions } from './session.js';

export interface RateLimits {
  loginPerIp: number;
  loginPerEmail: number;
  registerPerIp: number;
}

export const DEFAULT_RATE_LIMITS: RateLimits = {
  loginPerIp: 50,
  loginPerEmail: 10,
  registerPerIp: 10,
};

// Счётчики хранятся в памяти процесса: при нескольких экземплярах сервера нужен общий store.
const limiter = (windowMs: number, limit: number, extra: Partial<Options> = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, 'RATE_LIMITED', 'Слишком много попыток. Повторите позже'));
    },
    ...extra,
  });

const profile = ({ user, company, role, csrfToken, mustChangePassword }: AuthContext) => ({
  user,
  company,
  role,
  csrfToken,
  mustChangePassword,
});

export const authRouter = (db: Db, sessions: Sessions, limits: RateLimits) => {
  const router = Router();
  const minutes = (n: number) => n * 60_000;

  const loginByIp = limiter(minutes(15), limits.loginPerIp, { skipSuccessfulRequests: true });
  const loginByEmail = limiter(minutes(15), limits.loginPerEmail, {
    skipSuccessfulRequests: true,
    keyGenerator: (req: Request) =>
      String((req.body as { email?: unknown } | undefined)?.email ?? '')
        .trim()
        .toLowerCase()
        .slice(0, 254),
  });

  const signIn = async (
    req: Request,
    res: Response,
    memberId: string,
    status: number,
    remember = false,
  ) => {
    const csrfToken = await sessions.start(req, res, memberId, remember);
    const member = await db.companyMember.findUniqueOrThrow({
      where: { id: memberId },
      include: { user: true, company: true },
    });
    const { user, company } = member;
    res.status(status).json({
      user: { id: user.id, email: user.email, fullName: user.fullName },
      company: { id: company.id, name: company.name, currency: company.currency },
      role: member.role.toLowerCase(),
      csrfToken,
      mustChangePassword: user.mustChangePassword,
    });
  };

  router.post('/auth/register', limiter(minutes(60), limits.registerPerIp), async (req, res) => {
    const memberId = await register(db, registerSchema.parse(req.body));
    await signIn(req, res, memberId, 201);
  });

  router.post('/auth/login', loginByIp, loginByEmail, async (req, res) => {
    const input = loginSchema.parse(req.body);
    await signIn(req, res, await authenticate(db, input), 200, input.remember);
  });

  router.post('/auth/logout', async (req, res) => {
    const auth = await sessions.find(req);
    if (auth) assertCsrfToken(req, auth.csrfToken);
    await sessions.end(res, auth?.sessionId);
    res.status(204).end();
  });

  const pending = requireAuth(sessions, { allowPendingPassword: true });

  router.get('/me', pending, (req, res) => {
    res.json(profile(getAuth(req)));
  });

  // Подбор текущего пароля с украденной сессией ограничен так же, как вход.
  const changeLimit = limiter(minutes(15), limits.loginPerEmail, {
    skipSuccessfulRequests: true,
    keyGenerator: (req: Request) => getAuth(req).userId,
  });

  router.patch('/me', pending, async (req, res) => {
    const { fullName } = updateProfileSchema.parse(req.body);
    const auth = getAuth(req);
    await db.user.update({ where: { id: auth.userId }, data: { fullName } });
    res.json(profile({ ...auth, user: { ...auth.user, fullName } }));
  });

  router.post('/auth/change-password', pending, changeLimit, async (req, res) => {
    await changePassword(db, getAuth(req), changePasswordSchema.parse(req.body));
    res.status(204).end();
  });

  return router;
};
