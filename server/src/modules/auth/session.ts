import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import type { Db } from '../../shared/db.js';
import type { Env } from '../../shared/env.js';
import type { Role } from './rbac.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** С «Запомнить меня» — 30 дней, без — cookie до закрытия браузера и не дольше суток. */
export const SESSION_TTL_MS = { remembered: 30 * DAY_MS, temporary: DAY_MS } as const;

/** Всё, чему сервер доверяет о текущем пользователе. Берётся только из БД по сессии. */
export interface AuthContext {
  sessionId: string;
  csrfToken: string;
  memberId: string;
  userId: string;
  companyId: string;
  role: Role;
  mustChangePassword: boolean;
  user: { id: string; email: string; fullName: string };
  company: { id: string; name: string; currency: string };
}

const token = () => randomBytes(32).toString('base64url');
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export const toRole = (role: 'OWNER' | 'ADMIN' | 'MANAGER') => role.toLowerCase() as Role;

export const createSessions = (db: Db, env: Env) => {
  const secure = env.NODE_ENV === 'production';
  const cookieName = secure ? '__Host-ap_session' : 'ap_session';
  const cookieOptions: CookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: '/' };

  const readToken = (req: Request): string | undefined => {
    const value: unknown = req.cookies?.[cookieName];
    return typeof value === 'string' && value ? value : undefined;
  };

  const find = async (req: Request): Promise<AuthContext | null> => {
    const raw = readToken(req);
    if (!raw) return null;
    const session = await db.session.findUnique({
      where: { tokenHash: sha256(raw) },
      include: { member: { include: { user: true, company: true } } },
    });
    if (!session || session.expiresAt <= new Date()) return null;
    const { member } = session;
    if (member.status !== 'ACTIVE' || member.user.status !== 'ACTIVE') return null;
    return {
      sessionId: session.id,
      csrfToken: session.csrfToken,
      memberId: member.id,
      userId: member.userId,
      companyId: member.companyId,
      role: toRole(member.role),
      mustChangePassword: member.user.mustChangePassword,
      user: { id: member.user.id, email: member.user.email, fullName: member.user.fullName },
      company: {
        id: member.company.id,
        name: member.company.name,
        currency: member.company.currency,
      },
    };
  };

  /** Новый токен на каждый вход; прежняя сессия этого браузера удаляется. */
  const start = async (req: Request, res: Response, memberId: string, remember: boolean) => {
    const ttl = remember ? SESSION_TTL_MS.remembered : SESSION_TTL_MS.temporary;
    const raw = token();
    const csrfToken = token();
    const previous = readToken(req);
    await db.session.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: new Date() } },
          ...(previous ? [{ tokenHash: sha256(previous) }] : []),
        ],
      },
    });
    await db.session.create({
      data: {
        tokenHash: sha256(raw),
        csrfToken,
        memberId,
        expiresAt: new Date(Date.now() + ttl),
      },
    });
    res.cookie(cookieName, raw, { ...cookieOptions, ...(remember && { maxAge: ttl }) });
    return csrfToken;
  };

  const end = async (res: Response, sessionId?: string) => {
    if (sessionId) await db.session.deleteMany({ where: { id: sessionId } });
    res.clearCookie(cookieName, cookieOptions);
  };

  return { find, start, end };
};

export type Sessions = ReturnType<typeof createSessions>;
