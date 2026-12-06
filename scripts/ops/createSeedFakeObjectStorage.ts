import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createOpsS3Client, loadOpsS3Config } from '../../apps/api/src/ops/loadOpsConfig.js';
import type { SeedFakeObjectStorage } from './withSeedFakeImages.js';

export function createSeedFakeObjectStorage(env: NodeJS.ProcessEnv) {
  const config = loadOpsS3Config(env);
  const client = createOpsS3Client(config);
  const storage: SeedFakeObjectStorage = {
    put: async (key, bytes, contentType = 'image/jpeg') => {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: bytes,
          ContentType: contentType,
          ContentLength: bytes.length,
        }),
        { abortSignal: AbortSignal.timeout(30_000) },
      );
    },
    delete: async (key) => {
      await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }), {
        abortSignal: AbortSignal.timeout(30_000),
      });
    },
  };
  return { storage, close: () => client.destroy() };
}
