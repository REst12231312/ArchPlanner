import type { Prisma } from '../../generated/prisma/client.js';
import { fileLinks } from '../files/files.service.js';
import { wallColorOf } from './design.js';

/** Что нужно карточке проекта: комната, покрытие на полу и последняя сумма. */
export const withSummary = {
  rooms: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 1,
    include: {
      materials: { where: { surfaceType: 'FLOOR' }, include: { product: true } },
    },
  },
  quotes: { orderBy: { number: 'desc' }, take: 1, select: { totalMinor: true } },
  estimates: {
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: 1,
    select: { totalMinor: true },
  },
} satisfies Prisma.ProjectInclude;

type SummaryRow = Prisma.ProjectGetPayload<{ include: typeof withSummary }>;

export const toSummary = (p: SummaryRow) => {
  const room = p.rooms[0];
  const product = room?.materials[0]?.product;
  const quote = p.quotes[0];
  // Выпущенное предложение важнее позднейшего черновика расчёта.
  const amount = quote ?? p.estimates[0];
  return {
    room: room
      ? {
          lengthM: Number(room.lengthM.toString()),
          widthM: Number(room.widthM.toString()),
          heightM: Number(room.heightM.toString()),
          wallColor: wallColorOf(room.designJson),
        }
      : null,
    material: product
      ? {
          name: product.name,
          textureUrl: product.textureFileId ? fileLinks(product.textureFileId).thumbUrl : null,
        }
      : null,
    amountMinor: amount ? Number(amount.totalMinor) : null,
    amountFrom: quote ? ('quote' as const) : amount ? ('estimate' as const) : null,
  };
};
