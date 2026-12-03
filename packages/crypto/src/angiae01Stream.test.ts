import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  ANGIAE01_CHUNK_BYTES,
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_HEADER_BYTES,
  angiae01EncryptedLength,
  angiae01PlaintextLength,
  buildAngiae01ObjectAadPrefix,
  extractFamilyIdFromObjectKey,
  parseAngiae01Header,
} from './angiae01Format.js';
import { createAngiae01DecryptStream } from './angiae01DecryptStream.js';
import { createAngiae01EncryptStream, encryptBytesToAngiae01 } from './angiae01EncryptStream.js';
import { deriveFamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionIntegrityError } from './errors.js';
import { generateFamilyDek } from './familyDataKeyWrap.js';

const famA = '11111111-1111-4111-8111-111111111111';
const famB = '22222222-2222-4222-8222-222222222222';
const objKey = `families/${famA}/profiles/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/documents/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/upload.jpg`;
const subA = deriveFamilySubkeys(generateFamilyDek(), famA, 1);
const aadA = buildAngiae01ObjectAadPrefix(famA, objKey);

async function pipeStream(
  input: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  transform: NodeJS.ReadWriteStream,
): Promise<Buffer> {
  const source = Readable.from(input);
  source.pipe(transform);
  const chunks: Buffer[] = [];
  for await (const chunk of transform as AsyncIterable<Buffer>) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

describe('Chuẩn stream ANGIAE01 64 KiB (SPEC-086, Tech Spec §11.3)', () => {
  it('TC-956: xử lý chính xác biên 0 byte (42B), bội 64 KiB (1×, 2×), 64 KiB + 1 và từ chối header/dữ liệu giả mạo', async () => {
    expect(ANGIAE01_HEADER_BYTES).toBe(26);
    expect(ANGIAE01_CHUNK_BYTES).toBe(65_536);
    expect(ANGIAE01_CONTENT_TYPE).toBe('application/octet-stream');
    expect(extractFamilyIdFromObjectKey(objKey)).toBe(famA);
    expect(() => extractFamilyIdFromObjectKey('invalid/path')).toThrow(EncryptionIntegrityError);

    for (const [plainLen, encLen] of [
      [0, 42],
      [65_536, 65_578],
      [65_537, 65_595],
      [131_072, 131_130],
    ] as const) {
      expect(angiae01EncryptedLength(plainLen)).toBe(encLen);
      expect(angiae01PlaintextLength(encLen)).toBe(plainLen);

      const plain = Buffer.alloc(plainLen, (plainLen % 251) + 1);
      async function* microChunks() {
        for (let i = 0; i < plain.length; i += 4093) {
          yield plain.subarray(i, i + 4093);
        }
      }
      const encStreamed = await pipeStream(
        microChunks(),
        createAngiae01EncryptStream({ dekVersion: 1, key: subA.objKey, aadPrefixBytes: aadA }),
      );
      expect(encStreamed.subarray(0, 8).toString('ascii')).toBe('ANGIAE01');
      expect(encStreamed.byteLength).toBe(encLen);
      const decStreamed = await pipeStream(
        [encStreamed.subarray(0, 10), encStreamed.subarray(10, 77), encStreamed.subarray(77)],
        createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA }),
      );
      expect(decStreamed.equals(plain)).toBe(true);
    }

    for (const badLen of [0, 41, 65_579, 65_594]) {
      expect(() => angiae01PlaintextLength(badLen)).toThrow(EncryptionIntegrityError);
    }

    const twoChunkEnc = encryptBytesToAngiae01(
      { dekVersion: 1, key: subA.objKey, aadPrefixBytes: aadA },
      Buffer.alloc(131_072, 9),
    );
    const badChunkSize = Buffer.from(twoChunkEnc);
    badChunkSize.writeUInt32BE(131_072, 10);
    expect(() => parseAngiae01Header(badChunkSize.subarray(0, 26))).toThrow(EncryptionIntegrityError);
    await expect(
      pipeStream([badChunkSize], createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA })),
    ).rejects.toThrow(EncryptionIntegrityError);

    const badMagic = Buffer.from(twoChunkEnc);
    badMagic.write('BADMAGIC', 0, 'ascii');
    await expect(
      pipeStream([badMagic], createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA })),
    ).rejects.toThrow(EncryptionIntegrityError);

    await expect(
      pipeStream(
        [twoChunkEnc.subarray(0, 65_578)],
        createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA }),
      ),
    ).rejects.toThrow(EncryptionIntegrityError);

    await expect(
      pipeStream(
        [Buffer.concat([twoChunkEnc, Buffer.from([0])])],
        createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA }),
      ),
    ).rejects.toThrow(EncryptionIntegrityError);
  });

  it('TC-946: tráo chunk hoặc sửa header/AAD/object_key làm giải mã thất bại ngay lập tức', async () => {
    const plain = Buffer.concat([Buffer.alloc(65_536, 0xaa), Buffer.alloc(65_536, 0xbb)]);
    const enc = encryptBytesToAngiae01({ dekVersion: 1, key: subA.objKey, aadPrefixBytes: aadA }, plain);
    const chunk0 = enc.subarray(26, 26 + 65_552);
    const chunk1 = enc.subarray(26 + 65_552);
    const swapped = Buffer.concat([enc.subarray(0, 26), chunk1, chunk0]);

    await expect(
      pipeStream([swapped], createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA })),
    ).rejects.toThrow(EncryptionIntegrityError);

    await expect(
      pipeStream(
        [enc],
        createAngiae01DecryptStream({
          key: subA.objKey,
          aadPrefixBytes: buildAngiae01ObjectAadPrefix(famB, objKey),
        }),
      ),
    ).rejects.toThrow(EncryptionIntegrityError);
  });

  it('TC-945: stream 10 MiB bắt đầu bằng FF D8 FF cho ciphertext không lộ magic bytes JPEG và giữ RSS < 256 MB', async () => {
    const size = 10 * 1024 * 1024;
    const jpeg = Buffer.alloc(size, 0x33);
    jpeg.set([0xff, 0xd8, 0xff, 0xe0], 0);
    const expectedHash = createHash('sha256').update(jpeg).digest('hex');

    const encChunks: Buffer[] = [];
    const encStream = createAngiae01EncryptStream({ dekVersion: 1, key: subA.objKey, aadPrefixBytes: aadA });
    const src = Readable.from(
      (function* () {
        for (let i = 0; i < jpeg.length; i += 65_536) yield jpeg.subarray(i, i + 65_536);
      })(),
    );
    src.pipe(encStream);
    for await (const c of encStream as AsyncIterable<Buffer>) encChunks.push(c);
    const enc = Buffer.concat(encChunks);

    expect(enc.subarray(0, 8).toString('ascii')).toBe('ANGIAE01');
    expect(enc.subarray(0, 32).includes(Buffer.from([0xff, 0xd8, 0xff]))).toBe(false);
    expect(enc.byteLength).toBe(angiae01EncryptedLength(size));

    const dec = await pipeStream(
      [enc],
      createAngiae01DecryptStream({ key: subA.objKey, aadPrefixBytes: aadA }),
    );
    expect(createHash('sha256').update(dec).digest('hex')).toBe(expectedHash);
    expect(process.memoryUsage().rss).toBeLessThan(256 * 1024 * 1024);
  });
});
