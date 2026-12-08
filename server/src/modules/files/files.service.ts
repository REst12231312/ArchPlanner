import { createHash, randomUUID } from 'node:crypto';
import type { Db } from '../../shared/db.js';
import { notFound, parseId } from '../../shared/ids.js';
import type { AuthContext } from '../auth/session.js';
import { processImage } from './image.js';
import type { Storage } from './storage.js';

export const PURPOSES = {
  image: 'PRODUCT_IMAGE',
  texture: 'PRODUCT_TEXTURE',
  logo: 'COMPANY_LOGO',
} as const;

export const fileLinks = (id: string) => ({
  id,
  url: `/api/v1/files/${id}`,
  thumbUrl: `/api/v1/files/${id}?variant=thumb`,
});

const missing = 'Файл не найден';

export const filesService = (db: Db, storage: Storage, auth: AuthContext) => {
  const { companyId } = auth;

  return {
    async upload(data: Buffer, purpose: keyof typeof PURPOSES) {
      const { full, thumb } = await processImage(data);
      const name = randomUUID();
      const storageKey = `${companyId}/${name}.webp`;
      const thumbKey = `${companyId}/${name}.thumb.webp`;
      try {
        await storage.put(storageKey, full);
        await storage.put(thumbKey, thumb);
        const file = await db.fileAsset.create({
          data: {
            companyId,
            storageKey,
            thumbKey,
            mimeType: 'image/webp',
            sizeBytes: full.length,
            checksum: createHash('sha256').update(full).digest('hex'),
            purpose: PURPOSES[purpose],
          },
        });
        return fileLinks(file.id);
      } catch (error) {
        await Promise.allSettled([storage.remove(storageKey), storage.remove(thumbKey)]);
        throw error;
      }
    },

    async read(rawId: unknown, variant: 'original' | 'thumb') {
      const id = parseId(rawId, missing);
      const file = await db.fileAsset.findFirst({
        where: { id, companyId, purpose: { in: Object.values(PURPOSES) } },
      });
      if (!file) throw notFound(missing);
      const data = await storage.get(
        variant === 'thumb' ? (file.thumbKey ?? file.storageKey) : file.storageKey,
      );
      return { data, mimeType: file.mimeType };
    },
  };
};
