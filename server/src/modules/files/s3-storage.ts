import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { Storage } from './storage.js';

export interface S3Options {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Для S3-совместимых провайдеров, отличных от AWS. */
  endpoint?: string | undefined;
  forcePathStyle: boolean;
}

/** Бакет должен быть приватным: файлы отдаёт только API после проверки компании. */
export const createS3Storage = (options: S3Options): Storage => {
  const client = new S3Client({
    region: options.region,
    forcePathStyle: options.forcePathStyle,
    ...(options.endpoint && { endpoint: options.endpoint }),
    credentials: {
      accessKeyId: options.accessKeyId,
      secretAccessKey: options.secretAccessKey,
    },
    // Не все совместимые провайдеры принимают дополнительные контрольные суммы SDK.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  const target = (Key: string) => ({ Bucket: options.bucket, Key });

  return {
    async put(key, data) {
      await client.send(new PutObjectCommand({ ...target(key), Body: data }));
    },
    async get(key) {
      const response = await client.send(new GetObjectCommand(target(key)));
      if (!response.Body) throw new Error(`Пустой объект: ${key}`);
      return Buffer.from(await response.Body.transformToByteArray());
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand(target(key)));
    },
  };
};
