import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EncryptionConfigError } from './errors.js';
import { loadHealthMasterKeys } from './loadHealthMasterKeys.js';

const key1 = Buffer.alloc(32, 0x11).toString('base64');
const key2 = Buffer.alloc(32, 0x22).toString('base64');

describe('Nạp và kiểm tra vòng khóa chủ HEALTH_DATA_MASTER_KEYS (SPEC-087, BR-088)', () => {
  it('TC-941: đọc vòng khóa xoay vòng và tách miền KEK_wrap với KEK_queue qua HKDF-SHA256', () => {
    const ring = loadHealthMasterKeys({
      masterKeysEnv: `k2:${key2}, k1:${key1}`,
    });

    expect(ring.active.kekId).toBe('k2');
    expect(ring.keys.size).toBe(2);
    expect(ring.keys.get('k1')?.kekId).toBe('k1');

    const wrapBytes = ring.active.wrapKey.export();
    const queueBytes = ring.active.queueKey.export();
    expect(wrapBytes).toHaveLength(32);
    expect(queueBytes).toHaveLength(32);
    expect(wrapBytes.equals(queueBytes)).toBe(false);
    expect(wrapBytes.equals(Buffer.alloc(32, 0x22))).toBe(false);
  });

  it('TC-943: ưu tiên HEALTH_DATA_MASTER_KEYS_FILE hơn biến môi trường', () => {
    const dir = mkdtempSync(join(tmpdir(), 'angia-kek-'));
    try {
      const filePath = join(dir, 'master-keys');
      writeFileSync(filePath, `file-k2:${key2}\n`);

      const ring = loadHealthMasterKeys({
        masterKeysFile: filePath,
        masterKeysEnv: `env-k1:${key1}`,
      });

      expect(ring.active.kekId).toBe('file-k2');
      expect(ring.keys.has('env-k1')).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('TC-943: fail-fast khi thiếu KEK, sai đường dẫn file, khóa < 32B / > 32B hoặc trùng kek_id', () => {
    expect(() => loadHealthMasterKeys({})).toThrow(EncryptionConfigError);
    expect(() => loadHealthMasterKeys({ masterKeysEnv: '   ' })).toThrow(EncryptionConfigError);
    expect(() => loadHealthMasterKeys({ masterKeysFile: '/tmp/angia-nonexistent-master-key-file' })).toThrow(
      EncryptionConfigError,
    );
    expect(() => loadHealthMasterKeys({ masterKeysEnv: 'k1' })).toThrow(EncryptionConfigError);
    expect(() => loadHealthMasterKeys({ masterKeysEnv: 'bad id:abc' })).toThrow(EncryptionConfigError);
    expect(() =>
      loadHealthMasterKeys({ masterKeysEnv: `k1:${Buffer.alloc(16, 1).toString('base64')}` }),
    ).toThrow(EncryptionConfigError);
    expect(() =>
      loadHealthMasterKeys({ masterKeysEnv: `k1:${Buffer.alloc(31, 1).toString('base64')}` }),
    ).toThrow(EncryptionConfigError);
    expect(() =>
      loadHealthMasterKeys({ masterKeysEnv: `k1:${Buffer.alloc(48, 1).toString('base64')}` }),
    ).toThrow(EncryptionConfigError);
    expect(() => loadHealthMasterKeys({ masterKeysEnv: 'k1:not-valid-base64!!!' })).toThrow(
      EncryptionConfigError,
    );
    expect(() => loadHealthMasterKeys({ masterKeysEnv: `k1:${key1},k1:${key2}` })).toThrow(
      EncryptionConfigError,
    );
  });

  it('TC-943: từ chối KEK trùng giá trị chuỗi hoặc trùng byte giải mã base64 với secret khác', () => {
    const rawUtf8Secret = 'secret-32-bytes-collision-check!';
    const b64OfUtf8Secret = Buffer.from(rawUtf8Secret, 'utf8').toString('base64');

    expect(() =>
      loadHealthMasterKeys({
        masterKeysEnv: `k1:${key1}`,
        forbiddenSecrets: [{ name: 'SESSION_COOKIE_SECRET', value: key1 }],
      }),
    ).toThrow(EncryptionConfigError);

    expect(() =>
      loadHealthMasterKeys({
        masterKeysEnv: `k1:${b64OfUtf8Secret}`,
        forbiddenSecrets: [{ name: 'INVITATION_ENCRYPTION_KEY', value: rawUtf8Secret }],
      }),
    ).toThrow(EncryptionConfigError);

    const binarySecret = Buffer.alloc(32, 0x55).toString('base64');
    expect(() =>
      loadHealthMasterKeys({
        masterKeysEnv: `k1:${binarySecret}`,
        forbiddenSecrets: [{ name: 'USERNAME_HASH_SECRET', value: binarySecret }],
      }),
    ).toThrow(EncryptionConfigError);
  });
});
