import type { Prisma } from '../generated/prisma/client.js';
import type { AuthContext } from '../modules/auth/session.js';

/** Запись в журнал действий. Внутри транзакции — тогда действие без записи не происходит. */
export const logActivity = (
  tx: Prisma.TransactionClient,
  auth: AuthContext,
  entry: {
    entityType: 'company' | 'quote' | 'member';
    entityId: string;
    action: string;
    metadata?: Prisma.InputJsonValue;
  },
) =>
  tx.activityLog.create({
    data: {
      companyId: auth.companyId,
      userId: auth.userId,
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      ...(entry.metadata !== undefined && { metadataJson: entry.metadata }),
    },
  });
