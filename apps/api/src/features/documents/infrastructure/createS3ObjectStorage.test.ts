import {
  ANGIAE01_CHUNK_BYTES,
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_HEADER_BYTES,
  angiae01EncryptedLength,
  buildAngiae01ObjectAadPrefix,
  deriveFamilySubkeys,
  EncryptionIntegrityError,
  generateFamilyDek,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { GetObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { expect, it } from 'vitest';
import { createS3ObjectReader } from './createS3ObjectReader.js';
import { createS3ObjectStorage } from './createS3ObjectStorage.js';

it('hủy PUT treo và đóng stream đầu vào để transaction có thể rollback', async () => {
  let stream: Readable | undefined;
  const client = {
    send: (command: { input: { Body: Readable } }, options?: { abortSignal?: AbortSignal }) => {
      stream = command.input.Body;
      return new Promise((_resolve, reject) => {
        options?.abortSignal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    },
  } as unknown as S3Client;
  const storage = createS3ObjectStorage(client, 'bucket', 10);
  const pending = storage.put('key', new Blob(['jpeg']).stream(), 'image/jpeg', 4);
  const rejected = expect(pending).rejects.toThrow('aborted');
  await rejected;
  expect(stream?.destroyed).toBe(true);
});

it('TC-945 & TC-959: mã hóa streaming object uploaded lên S3 với ANGIAE01 và giải mã nguyên byte', async () => {
  const famId = '11111111-1111-4111-8111-111111111111';
  const key = `families/${famId}/profiles/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/documents/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/upload.jpg`;
  const sub = deriveFamilySubkeys(generateFamilyDek(), famId, 1);
  const provider: FamilyObjectKeyProvider = {
    getActiveObjectKey: async () => ({ dekVersion: 1, key: sub.objKey }),
    getObjectKeyByVersion: async () => sub.objKey,
  };

  const stored = new Map<string, { body: Buffer; contentType: string; contentLength: number }>();
  const client = {
    send: async (command: unknown) => {
      if (command instanceof PutObjectCommand) {
        const chunks: Buffer[] = [];
        for await (const c of command.input.Body as AsyncIterable<Buffer>) {
          chunks.push(Buffer.from(c));
        }
        const body = Buffer.concat(chunks);
        stored.set(command.input.Key!, {
          body,
          contentType: command.input.ContentType!,
          contentLength: command.input.ContentLength!,
        });
        return {};
      }
      if (command instanceof GetObjectCommand) {
        const item = stored.get(command.input.Key!);
        if (!item) return {};
        return {
          Body: Object.assign(Readable.from([item.body]), {
            transformToWebStream: () => Readable.toWeb(Readable.from([item.body])),
          }),
          ContentType: item.contentType,
          ContentLength: item.contentLength,
        };
      }
      return {};
    },
  } as unknown as S3Client;

  const plain = Buffer.alloc(ANGIAE01_CHUNK_BYTES + 123, 0x42);
  plain.set([0xff, 0xd8, 0xff, 0xe0], 0);
  const storage = createS3ObjectStorage(client, 'bucket', 30_000, provider);
  await storage.put(key, new Blob([plain]).stream(), 'image/jpeg', plain.byteLength);

  const raw = stored.get(key)!;
  expect(raw.contentType).toBe(ANGIAE01_CONTENT_TYPE);
  expect(raw.contentLength).toBe(angiae01EncryptedLength(plain.byteLength));
  expect(raw.body.subarray(0, 8).toString('ascii')).toBe('ANGIAE01');
  expect(raw.body.subarray(0, ANGIAE01_HEADER_BYTES + 8).includes(Buffer.from([0xff, 0xd8, 0xff]))).toBe(
    false,
  );

  const reader = createS3ObjectReader(client, 'bucket', provider);
  const readObj = await reader.get(key);
  expect(readObj?.contentLength).toBe(plain.byteLength);
  const dec = Buffer.from(await new Response(readObj!.body).arrayBuffer());
  expect(dec.equals(plain)).toBe(true);

  // Sửa 1 bit của tag -> stream đọc thất bại
  raw.body[raw.body.byteLength - 1] = raw.body[raw.body.byteLength - 1]! ^ 0x01;
  const tamperedObj = await reader.get(key);
  await expect(new Response(tamperedObj!.body).arrayBuffer()).rejects.toThrow(EncryptionIntegrityError);
  expect(buildAngiae01ObjectAadPrefix(famId, key).length).toBeGreaterThan(0);
});
