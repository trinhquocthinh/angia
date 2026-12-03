import {
  ANGIAE01_CONTENT_TYPE,
  angiae01EncryptedLength,
  buildAngiae01ObjectAadPrefix,
  createAngiae01EncryptStream,
  extractFamilyIdFromObjectKey,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { DeleteObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import type { ObjectStorage } from '../application/ports.js';

export function createS3ObjectStorage(
  client: S3Client,
  bucket: string,
  timeoutMs = 30_000,
  crypto?: FamilyObjectKeyProvider,
): ObjectStorage {
  return {
    // Luồng cần ContentLength biết trước; SDK không tự đệm cả tệp vào bộ nhớ.
    put: async (key, body, contentType, contentLength) => {
      const input = Readable.fromWeb(body as NodeReadableStream<Uint8Array>);
      if (!crypto) {
        try {
          await client.send(
            new PutObjectCommand({
              Bucket: bucket,
              Key: key,
              Body: input,
              ContentType: contentType,
              ContentLength: contentLength,
            }),
            { abortSignal: AbortSignal.timeout(timeoutMs) },
          );
        } finally {
          input.destroy();
        }
        return;
      }

      const familyId = extractFamilyIdFromObjectKey(key);
      const activeKey = await crypto.getActiveObjectKey(familyId);
      const encrypt = createAngiae01EncryptStream({
        dekVersion: activeKey.dekVersion,
        key: activeKey.key,
        aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, key),
      });
      input.on('error', (err) => encrypt.destroy(err));
      input.pipe(encrypt);
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: encrypt,
            ContentType: ANGIAE01_CONTENT_TYPE,
            ContentLength: angiae01EncryptedLength(contentLength),
          }),
          { abortSignal: AbortSignal.timeout(timeoutMs) },
        );
      } finally {
        input.destroy();
        encrypt.destroy();
      }
    },
    delete: async (key) => {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), {
        abortSignal: AbortSignal.timeout(timeoutMs),
      });
    },
  };
}
