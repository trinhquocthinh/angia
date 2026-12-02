import {
  ANGIAE01_CHUNK_BYTES,
  buildAngiae01ObjectAadPrefix,
  deriveFamilySubkeys,
  encryptBytesToAngiae01,
  EncryptionIntegrityError,
  generateFamilyDek,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { expect, it, vi } from 'vitest';
import { createExportImageReader } from './createExportImageReader.js';

it('TC-945: giải mã streaming ảnh chứng từ ANGIAE01 khi đóng gói xuất dữ liệu và chặn giả mạo', async () => {
  const famId = '11111111-1111-4111-8111-111111111111';
  const key = `families/${famId}/profiles/p/documents/d/images/c.jpg`;
  const sub = deriveFamilySubkeys(generateFamilyDek(), famId, 1);
  const provider: FamilyObjectKeyProvider = {
    getActiveObjectKey: async () => ({ dekVersion: 1, key: sub.objKey }),
    getObjectKeyByVersion: async () => sub.objKey,
  };
  const plain = Buffer.alloc(ANGIAE01_CHUNK_BYTES + 50, 0x77);
  const enc = encryptBytesToAngiae01(
    { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, key) },
    plain,
  );
  const send = vi.fn();
  const reader = createExportImageReader({ send } as unknown as S3Client, 'bucket', provider);

  send.mockResolvedValueOnce({ Body: Readable.from([enc]) });
  const parts: Buffer[] = [];
  for await (const chunk of reader.read(key)) parts.push(Buffer.from(chunk));
  expect(Buffer.concat(parts).equals(plain)).toBe(true);

  const tampered = Buffer.from(enc);
  tampered[tampered.byteLength - 1] = tampered[tampered.byteLength - 1]! ^ 0x01;
  send.mockResolvedValueOnce({ Body: Readable.from([tampered]) });
  await expect(async () => {
    let seen = 0;
    for await (const chunk of reader.read(key)) {
      seen += chunk.byteLength;
    }
    return seen;
  }).rejects.toThrow(EncryptionIntegrityError);
});
