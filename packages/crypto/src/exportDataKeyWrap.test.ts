import { createSecretKey, randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  ANGIAE01_EXPORT_DEK_VERSION,
  EncryptionIntegrityError,
  EncryptionKeyUnavailableError,
  WRAPPED_EXPORT_DEK_BYTES,
  buildAngiae01ExportAadPrefix,
  decryptAngiae01ExportToBuffer,
  encryptBytesToAngiae01,
  generateExportDek,
  loadHealthMasterKeys,
  openAngiae01ExportWebReadStream,
  unwrapExportDek,
  wrapExportDek,
} from './index.js';

const K1 = `k1:${Buffer.alloc(32, 0x11).toString('base64')}`;
const K2 = `k2:${Buffer.alloc(32, 0x22).toString('base64')}`;

describe('exportDataKeyWrap & ANGIAE01 gói xuất (E34-S1-T3)', () => {
  it('TC-949: bọc export_dek 32B thành 60B với KEK đang hoạt động và giải mã lại đúng khóa', () => {
    const ring = loadHealthMasterKeys({ masterKeysEnv: K1 });
    const dek = generateExportDek();
    expect(dek.byteLength).toBe(32);

    const wrapped = wrapExportDek(ring, { exportId: 'exp-1', dek });
    expect(wrapped.kekId).toBe('k1');
    expect(wrapped.wrappedKey.byteLength).toBe(WRAPPED_EXPORT_DEK_BYTES);

    const unwrapped = unwrapExportDek(ring, {
      exportId: 'exp-1',
      kekId: wrapped.kekId,
      wrappedKey: wrapped.wrappedKey,
    });
    expect(unwrapped.export().equals(dek)).toBe(true);
  });

  it('TC-949: thiếu kek_id tương ứng ném EncryptionKeyUnavailableError; sửa ciphertext hoặc sai exportId ném EncryptionIntegrityError', () => {
    const ringK1 = loadHealthMasterKeys({ masterKeysEnv: K1 });
    const ringK2Only = loadHealthMasterKeys({ masterKeysEnv: K2 });
    const dek = generateExportDek();
    const wrapped = wrapExportDek(ringK1, { exportId: 'exp-1', dek });

    expect(() =>
      unwrapExportDek(ringK2Only, {
        exportId: 'exp-1',
        kekId: wrapped.kekId,
        wrappedKey: wrapped.wrappedKey,
      }),
    ).toThrow(EncryptionKeyUnavailableError);

    expect(() =>
      unwrapExportDek(ringK1, {
        exportId: 'exp-2',
        kekId: wrapped.kekId,
        wrappedKey: wrapped.wrappedKey,
      }),
    ).toThrow(EncryptionIntegrityError);

    const tampered = Buffer.from(wrapped.wrappedKey);
    tampered[wrapped.wrappedKey.byteLength - 1]! ^= 0xff;
    expect(() =>
      unwrapExportDek(ringK1, {
        exportId: 'exp-1',
        kekId: wrapped.kekId,
        wrappedKey: tampered,
      }),
    ).toThrow(EncryptionIntegrityError);
  });

  it('TC-955: xoay KEK k1 -> k2 (giữ k1 làm legacy) vẫn giải mã được export_dek và stream ANGIAE01 gói xuất', async () => {
    const ringBefore = loadHealthMasterKeys({ masterKeysEnv: K1 });
    const ringRotated = loadHealthMasterKeys({ masterKeysEnv: `${K2},${K1}` });
    const exportId = 'exp-rotate-1';
    const objectKey = `exports/${exportId}.zip`;
    const dek = generateExportDek();
    const wrapped = wrapExportDek(ringBefore, { exportId, dek });

    const plaintext = randomBytes(70_000);
    const keyObj = createSecretKey(dek);
    const encrypted = encryptBytesToAngiae01(
      {
        dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
        key: keyObj,
        aadPrefixBytes: buildAngiae01ExportAadPrefix(exportId, objectKey),
      },
      plaintext,
    );

    const unwrappedKey = unwrapExportDek(ringRotated, {
      exportId,
      kekId: wrapped.kekId,
      wrappedKey: wrapped.wrappedKey,
    });
    const decryptedBuf = await decryptAngiae01ExportToBuffer({
      source: Readable.from([encrypted]),
      exportId,
      objectKey,
      key: unwrappedKey,
    });
    expect(decryptedBuf.equals(plaintext)).toBe(true);

    const webStream = await openAngiae01ExportWebReadStream({
      source: Readable.from([encrypted]),
      exportId,
      objectKey,
      key: unwrappedKey,
    });
    const fromWeb = Buffer.from(await new Response(webStream).arrayBuffer());
    expect(fromWeb.equals(plaintext)).toBe(true);
  });

  it('TC-949: từ chối object gói xuất nếu header dek_version khác 0 hoặc sai objectKey AAD', async () => {
    const key = createSecretKey(randomBytes(32));
    const encryptedBadVer = encryptBytesToAngiae01(
      {
        dekVersion: 1,
        key,
        aadPrefixBytes: buildAngiae01ExportAadPrefix('exp-1', 'exports/exp-1.zip'),
      },
      Buffer.from('zip'),
    );
    await expect(
      decryptAngiae01ExportToBuffer({
        source: Readable.from([encryptedBadVer]),
        exportId: 'exp-1',
        objectKey: 'exports/exp-1.zip',
        key,
      }),
    ).rejects.toThrow(EncryptionIntegrityError);

    const encryptedValid = encryptBytesToAngiae01(
      {
        dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
        key,
        aadPrefixBytes: buildAngiae01ExportAadPrefix('exp-1', 'exports/exp-1.zip'),
      },
      Buffer.from('zip'),
    );
    await expect(
      decryptAngiae01ExportToBuffer({
        source: Readable.from([encryptedValid]),
        exportId: 'exp-1',
        objectKey: 'exports/other.zip',
        key,
      }),
    ).rejects.toThrow(EncryptionIntegrityError);
  });
});
