import {
  ANGIAE01_CONTENT_TYPE,
  angiae01EncryptedLength,
  buildAngiae01ObjectAadPrefix,
  deriveFamilySubkeys,
  encryptBytesToAngiae01,
  EncryptionIntegrityError,
  generateFamilyDek,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import { expect, it, vi } from 'vitest';
import { ImageConversionError } from '../../extraction/application/ImageConversionError.js';
import { createSanitizeStorage } from './createSanitizeStorage.js';

it('TC-417: đọc S3 có giới hạn byte, dừng stream quá lớn và giữ nguyên lỗi mạng', async () => {
  const send = vi.fn();
  const storage = createSanitizeStorage({ send } as unknown as S3Client, 'bucket');
  send.mockResolvedValueOnce({ Body: Readable.from([Buffer.from([1]), Buffer.from([2])]) });
  expect([...(await storage.get('key'))]).toEqual([1, 2]);
  const body = Readable.from([Buffer.alloc(10 * 1024 * 1024), Buffer.from([1])]);
  send.mockResolvedValueOnce({ Body: body });
  await expect(storage.get('key')).rejects.toThrow('image_unusable');
  expect(body.destroyed).toBe(true);
  send.mockRejectedValueOnce(new Error('network'));
  await expect(storage.get('key')).rejects.toThrow('network');
});

it('TC-416: lưu JPEG với ContentType/Length chính xác và xóa đúng khóa', async () => {
  const send = vi.fn().mockResolvedValue({});
  const storage = createSanitizeStorage({ send } as unknown as S3Client, 'bucket');
  await storage.put('new.jpg', new Uint8Array([1, 2]));
  expect(send.mock.calls[0]![0].input).toMatchObject({
    Bucket: 'bucket',
    Key: 'new.jpg',
    ContentType: 'image/jpeg',
    ContentLength: 2,
  });
  await storage.delete('old.jpg');
  expect(send.mock.calls[1]![0].input).toEqual({ Bucket: 'bucket', Key: 'old.jpg' });
});

it('TC-959: đọc uploaded và ghi ảnh đã làm sạch ở dạng ANGIAE01, vẫn chặn > 10 MiB bằng ImageConversionError', async () => {
  const famId = '11111111-1111-4111-8111-111111111111';
  const uploadKey = `families/${famId}/profiles/p/documents/d/upload.jpg`;
  const cleanKey = `families/${famId}/profiles/p/documents/d/images/c.jpg`;
  const sub = deriveFamilySubkeys(generateFamilyDek(), famId, 1);
  const provider: FamilyObjectKeyProvider = {
    getActiveObjectKey: async () => ({ dekVersion: 1, key: sub.objKey }),
    getObjectKeyByVersion: async () => sub.objKey,
  };

  const plain = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const encUpload = encryptBytesToAngiae01(
    { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, uploadKey) },
    plain,
  );
  const send = vi.fn();
  const storage = createSanitizeStorage({ send } as unknown as S3Client, 'bucket', provider);

  send.mockImplementationOnce(async (cmd: unknown) => {
    expect(cmd).toBeInstanceOf(GetObjectCommand);
    return { Body: Readable.from([encUpload]) };
  });
  expect(Buffer.from(await storage.get(uploadKey)).equals(plain)).toBe(true);

  const tampered = Buffer.from(encUpload);
  tampered[tampered.byteLength - 1] = tampered[tampered.byteLength - 1]! ^ 1;
  send.mockResolvedValueOnce({ Body: Readable.from([tampered]) });
  await expect(storage.get(uploadKey)).rejects.toThrow(EncryptionIntegrityError);

  const oversizedPlain = Buffer.alloc(10 * 1024 * 1024 + 1, 5);
  const oversizedEnc = encryptBytesToAngiae01(
    { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, uploadKey) },
    oversizedPlain,
  );
  const bigBody = Readable.from([oversizedEnc.subarray(0, 26 + 65552), oversizedEnc.subarray(26 + 65552)]);
  send.mockResolvedValueOnce({ Body: bigBody });
  await expect(storage.get(uploadKey)).rejects.toThrow(ImageConversionError);
  expect(bigBody.destroyed).toBe(true);

  let putContentType: string | undefined;
  let putContentLength: number | undefined;
  const writtenChunks: Buffer[] = [];
  send.mockImplementationOnce(
    async (cmd: { input: { Body: AsyncIterable<Buffer>; ContentType?: string; ContentLength?: number } }) => {
      putContentType = cmd.input.ContentType;
      putContentLength = cmd.input.ContentLength;
      for await (const c of cmd.input.Body) writtenChunks.push(Buffer.from(c));
      return {};
    },
  );
  await storage.put(cleanKey, plain);
  expect(putContentType).toBe(ANGIAE01_CONTENT_TYPE);
  expect(putContentLength).toBe(angiae01EncryptedLength(plain.byteLength));
  expect(Buffer.concat(writtenChunks).subarray(0, 8).toString('ascii')).toBe('ANGIAE01');
});
