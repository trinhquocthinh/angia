import type { FamilyObjectKeyProvider } from '@angia/crypto';
import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import { readS3ImageObject } from '../../../shared/storage/readS3ImageObject.js';
import type { ObjectReader } from '../application/ports.js';
import { ImageConversionError } from '../application/ImageConversionError.js';

export function createS3ObjectReader(
  client: S3Client,
  bucket: string,
  crypto?: FamilyObjectKeyProvider,
): ObjectReader {
  return {
    get: async (key) => {
      const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }), {
        abortSignal: AbortSignal.timeout(30_000),
      });
      if (!object.Body) throw new Error('Object S3 rỗng');
      return readS3ImageObject(
        object.Body as Readable | AsyncIterable<Uint8Array>,
        key,
        () => new ImageConversionError(),
        crypto,
      );
    },
  };
}
