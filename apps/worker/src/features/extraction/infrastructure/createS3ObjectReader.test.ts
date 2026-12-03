import {
  buildAngiae01ObjectAadPrefix,
  deriveFamilySubkeys,
  encryptBytesToAngiae01,
  EncryptionIntegrityError,
  generateFamilyDek,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import type { S3Client } from '@aws-sdk/client-s3';
import { expect, it, vi } from 'vitest';
import { ImageConversionError } from '../application/ImageConversionError.js';
import { createS3ObjectReader } from './createS3ObjectReader.js';

it('đọc tối đa 10 MiB, giữ nguyên byte và đóng stream ngay khi vượt giới hạn', async () => {
  const send = vi.fn();
  const reader = createS3ObjectReader({ send } as unknown as S3Client, 'bucket');
  const small = Readable.from([Buffer.from([1, 2, 3])]);
  send.mockResolvedValueOnce({ Body: Object.assign(small, { transformToByteArray: () => buffer(small) }) });
  expect([...(await reader.get('image'))]).toEqual([1, 2, 3]);
  const body = Readable.from([Buffer.alloc(10 * 1024 * 1024), Buffer.from([1])]);
  Object.assign(body, { transformToByteArray: () => buffer(body) });
  send.mockResolvedValueOnce({ Body: body });
  await expect(reader.get('oversized')).rejects.toThrow('image_unusable');
  expect(body.destroyed).toBe(true);
});

it('TC-945: giải mã stream ảnh ANGIAE01 cho worker OCR, từ chối tag giả và chặn > 10 MiB', async () => {
  const famId = '11111111-1111-4111-8111-111111111111';
  const key = `families/${famId}/profiles/p/documents/d/images/c.jpg`;
  const sub = deriveFamilySubkeys(generateFamilyDek(), famId, 1);
  const provider: FamilyObjectKeyProvider = {
    getActiveObjectKey: async () => ({ dekVersion: 1, key: sub.objKey }),
    getObjectKeyByVersion: async () => sub.objKey,
  };
  const plain = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);
  const enc = encryptBytesToAngiae01(
    { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, key) },
    plain,
  );
  const send = vi.fn();
  const reader = createS3ObjectReader({ send } as unknown as S3Client, 'bucket', provider);

  send.mockResolvedValueOnce({ Body: Readable.from([enc]) });
  expect(Buffer.from(await reader.get(key)).equals(plain)).toBe(true);

  const tampered = Buffer.from(enc);
  tampered[tampered.byteLength - 1] = tampered[tampered.byteLength - 1]! ^ 0xff;
  send.mockResolvedValueOnce({ Body: Readable.from([tampered]) });
  await expect(reader.get(key)).rejects.toThrow(EncryptionIntegrityError);

  const bigEnc = encryptBytesToAngiae01(
    { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, key) },
    Buffer.alloc(10 * 1024 * 1024 + 1, 2),
  );
  const bigBody = Readable.from([bigEnc]);
  send.mockResolvedValueOnce({ Body: bigBody });
  await expect(reader.get(key)).rejects.toThrow(ImageConversionError);
  expect(bigBody.destroyed).toBe(true);
});
