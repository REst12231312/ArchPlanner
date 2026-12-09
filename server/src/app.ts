import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { requireSameOrigin } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestLog } from './middleware/request-log.js';
import { staticClient } from './middleware/static-client.js';
import { authRouter, DEFAULT_RATE_LIMITS, type RateLimits } from './modules/auth/auth.routes.js';
import { createSessions } from './modules/auth/session.js';
import { companyRouter } from './modules/company/company.routes.js';
import { customersRouter } from './modules/customers/customers.routes.js';
import { estimatesRouter } from './modules/estimates/estimates.routes.js';
import { filesRouter } from './modules/files/files.routes.js';
import type { Storage } from './modules/files/storage.js';
import { productsRouter } from './modules/products/products.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { membersRouter } from './modules/members/members.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';
import { quotesRouter } from './modules/quotes/quotes.routes.js';
import type { Db } from './shared/db.js';
import type { Env } from './shared/env.js';

export const createApp = ({
  db,
  env,
  storage,
  rateLimits = DEFAULT_RATE_LIMITS,
}: {
  db: Db;
  env: Env;
  storage: Storage;
  rateLimits?: RateLimits;
}) => {
  const app = express();
  const sessions = createSessions(db, env);

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestLog(env.NODE_ENV !== 'test'));
  app.use(helmet());
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(requireSameOrigin(env.CLIENT_ORIGIN));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/v1', healthRouter(db));
  app.use('/api/v1', authRouter(db, sessions, rateLimits));
  app.use('/api/v1', membersRouter(db, sessions));
  app.use('/api/v1', filesRouter(db, sessions, storage));
  app.use('/api/v1', productsRouter(db, sessions, storage));
  app.use('/api/v1', customersRouter(db, sessions));
  app.use('/api/v1', projectsRouter(db, sessions));
  app.use('/api/v1', estimatesRouter(db, sessions));
  app.use('/api/v1', companyRouter(db, sessions));
  app.use('/api/v1', quotesRouter(db, sessions, storage));

  if (env.CLIENT_DIST) app.use(staticClient(env.CLIENT_DIST));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};
