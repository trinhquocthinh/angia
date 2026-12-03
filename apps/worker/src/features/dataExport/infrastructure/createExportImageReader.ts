import {
  Angiae01PlaintextLimitError,
  decryptAngiae01StreamChunks,
  extractFamilyIdFromObjectKey,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import type { DataExportDependencies } from '../application/ports.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function createExportImageReader(
  client: S3Client,
  bucket: string,
  crypto?: FamilyObjectKeyProvider,
): DataExportDependencies['images'] {
  return {
    read: async function* (key) {
      const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!Body) throw new Error('export_image_body_missing');
      if (crypto) {
        try {
          yield* decryptAngiae01StreamChunks({
            source: Body as Readable | AsyncIterable<Uint8Array>,
            familyId: extractFamilyIdFromObjectKey(key),
            objectKey: key,
            keyProvider: crypto,
            maxPlaintextBytes: MAX_IMAGE_BYTES,
          });
        } catch (error) {
          if (error instanceof Angiae01PlaintextLimitError) throw new Error('export_image_too_large');
          throw error;
        }
        return;
      }
      let size = 0;
      for await (const chunk of Body as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > MAX_IMAGE_BYTES) throw new Error('export_image_too_large');
        for (let offset = 0; offset < chunk.length; offset += 65536) {
          yield chunk.subarray(offset, offset + 65536);
        }
      }
    },
  };
}
