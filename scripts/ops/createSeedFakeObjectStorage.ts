import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { z } from 'zod';
import type { SeedFakeObjectStorage } from './withSeedFakeImages.js';

export function createSeedFakeObjectStorage(env: NodeJS.ProcessEnv) {
  const config = z
    .object({
      S3_ENDPOINT: z.url(),
      S3_REGION: z.string().min(1),
      S3_BUCKET: z.string().min(1),
      S3_ACCESS_KEY_ID: z.string().min(1),
      S3_SECRET_ACCESS_KEY: z.string().min(1),
      S3_FORCE_PATH_STYLE: z.enum(['true', 'false']),
    })
    .parse(env);
  const client = new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    forcePathStyle: config.S3_FORCE_PATH_STYLE === 'true',
    credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY },
    requestHandler: {
      connectionTimeout: 2_000,
      requestTimeout: 30_000,
      throwOnRequestTimeout: true,
      socketTimeout: 30_000,
    },
  });
  const storage: SeedFakeObjectStorage = {
    put: async (key, bytes) => {
      await client.send(
        new PutObjectCommand({
          Bucket: config.S3_BUCKET,
          Key: key,
          Body: bytes,
          ContentType: 'image/jpeg',
          ContentLength: bytes.length,
        }),
        { abortSignal: AbortSignal.timeout(30_000) },
      );
    },
    delete: async (key) => {
      await client.send(new DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: key }), {
        abortSignal: AbortSignal.timeout(30_000),
      });
    },
  };
  return { storage, close: () => client.destroy() };
}
