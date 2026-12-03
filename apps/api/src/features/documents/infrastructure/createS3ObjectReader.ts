import {
  ANGIAE01_CONTENT_TYPE,
  angiae01PlaintextLength,
  extractFamilyIdFromObjectKey,
  openAngiae01WebReadStream,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { GetObjectCommand, NoSuchKey, type S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import type { ObjectReader } from '../application/reviewPorts.js';

// Stream thẳng từ S3 qua API, không đệm cả ảnh vào bộ nhớ (API mem_limit 256 MB).
export function createS3ObjectReader(
  client: S3Client,
  bucket: string,
  crypto?: FamilyObjectKeyProvider,
): ObjectReader {
  return {
    get: async (key) => {
      try {
        const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        if (!object.Body) return null;
        if (!crypto) {
          return {
            body: object.Body.transformToWebStream() as ReadableStream<Uint8Array>,
            contentType: object.ContentType ?? ANGIAE01_CONTENT_TYPE,
            ...(typeof object.ContentLength === 'number' ? { contentLength: object.ContentLength } : {}),
          };
        }
        const familyId = extractFamilyIdFromObjectKey(key);
        const contentLength =
          typeof object.ContentLength === 'number'
            ? angiae01PlaintextLength(object.ContentLength)
            : undefined;
        const body = await openAngiae01WebReadStream({
          source: object.Body as Readable | AsyncIterable<Uint8Array>,
          familyId,
          objectKey: key,
          keyProvider: crypto,
        });
        return {
          body,
          contentType: object.ContentType ?? ANGIAE01_CONTENT_TYPE,
          ...(contentLength !== undefined ? { contentLength } : {}),
        };
      } catch (error) {
        if (error instanceof NoSuchKey) return null;
        throw error;
      }
    },
  };
}
