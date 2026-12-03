import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadWorkerConfig } from './loadWorkerConfig.js';

const validMasterKey = `k1:${Buffer.alloc(32, 7).toString('base64')}`;

const base = {
  STACK: 'dev',
  DATABASE_URL: 'postgres://angia_dev_app:x@localhost:5432/angia_dev',
  S3_ENDPOINT: 'http://localhost:3900',
  S3_REGION: 'garage',
  S3_BUCKET: 'angia-dev',
  S3_ACCESS_KEY_ID: 'GK0',
  S3_SECRET_ACCESS_KEY: 'secret',
  S3_FORCE_PATH_STYLE: 'true',
  AI_PROVIDER: 'fake',
  HEALTH_DATA_MASTER_KEYS: validMasterKey,
};

describe('Khóa chủ mã hóa dữ liệu sức khỏe trong cấu hình Worker (SPEC-087, BR-088)', () => {
  it('TC-943: ưu tiên HEALTH_DATA_MASTER_KEYS_FILE và fail-fast khi thiếu, < 32B hoặc trùng kek_id', () => {
    const dir = mkdtempSync(join(tmpdir(), 'angia-worker-kek-'));
    try {
      const filePath = join(dir, 'master-keys');
      writeFileSync(filePath, `w-k2:${Buffer.alloc(32, 8).toString('base64')}\n`);

      const config = loadWorkerConfig({
        ...base,
        HEALTH_DATA_MASTER_KEYS_FILE: filePath,
      });
      expect(config.healthDataMasterKeys.active.kekId).toBe('w-k2');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    expect(() => loadWorkerConfig({ ...base, HEALTH_DATA_MASTER_KEYS: undefined })).toThrow();
    expect(() =>
      loadWorkerConfig({ ...base, HEALTH_DATA_MASTER_KEYS: `k1:${Buffer.alloc(16, 1).toString('base64')}` }),
    ).toThrow();
    expect(() =>
      loadWorkerConfig({ ...base, HEALTH_DATA_MASTER_KEYS: `${validMasterKey},${validMasterKey}` }),
    ).toThrow();
  });
});
