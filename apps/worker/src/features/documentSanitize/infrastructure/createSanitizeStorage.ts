import {
  ANGIAE01_CONTENT_TYPE,
  angiae01EncryptedLength,
  buildAngiae01ObjectAadPrefix,
  createAngiae01EncryptStream,
  extractFamilyIdFromObjectKey,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { readS3ImageObject } from '../../../shared/storage/readS3ImageObject.js';
import { ImageConversionError } from '../../extraction/application/ImageConversionError.js';
import type { SanitizeDependencies } from '../application/ports.js';

async function putSanitizedObject(
  client: S3Client,
  bucket: string,
  key: string,
  bytes: Uint8Array,
  crypto?: FamilyObjectKeyProvider,
): Promise<void> {
  if (!crypto) {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: bytes,
        ContentType: 'image/jpeg',
        ContentLength: bytes.byteLength,
      }),
    );
    return;
  }
  const familyId = extractFamilyIdFromObjectKey(key);
  const activeKey = await crypto.getActiveObjectKey(familyId);
  const encrypt = createAngiae01EncryptStream({
    dekVersion: activeKey.dekVersion,
    key: activeKey.key,
    aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, key),
  });
  const input = Readable.from([bytes]);
  input.on('error', (err) => encrypt.destroy(err));
  input.pipe(encrypt);
  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: encrypt,
        ContentType: ANGIAE01_CONTENT_TYPE,
        ContentLength: angiae01EncryptedLength(bytes.byteLength),
      }),
    );
  } finally {
    input.destroy();
    encrypt.destroy();
  }
}

export function createSanitizeStorage(
  client: S3Client,
  bucket: string,
  crypto?: FamilyObjectKeyProvider,
): SanitizeDependencies['storage'] {
  return {
    get: async (key) => {
      const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!Body) throw new Error('image_body_missing');
      return readS3ImageObject(
        Body as Readable | AsyncIterable<Uint8Array>,
        key,
        () => new ImageConversionError(),
        crypto,
      );
    },
    put: (key, bytes) => putSanitizedObject(client, bucket, key, bytes, crypto),
    delete: async (key) => {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}
