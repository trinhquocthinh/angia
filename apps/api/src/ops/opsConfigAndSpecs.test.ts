import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EncryptionConfigError } from '@angia/crypto';
import { HEALTH_SCHEMA_ENCRYPTION } from '@src/shared/test/expectedHealthSchemaEncryption.js';
import { HEALTH_TABLE_CRYPTO_SPECS } from './healthTableCryptoSpecs.js';
import { loadOpsDbAndCryptoConfig, parseRotateDekArgs, parseVerifyEncryptionArgs } from './loadOpsConfig.js';

const K1 = `k1:${Buffer.alloc(32, 0x11).toString('base64')}`;
const K2 = `k2:${Buffer.alloc(32, 0x22).toString('base64')}`;

describe('TC-950/TC-952: cấu hình CLI ops và danh mục 17 bảng mã hóa (SPEC-087)', () => {
  it('TC-952: HEALTH_TABLE_CRYPTO_SPECS + source_documents bao phủ 100% cột enc1/hmac1 của 17 bảng', () => {
    const allTables = [...HEALTH_TABLE_CRYPTO_SPECS.map((s) => s.table), 'source_documents'];
    expect(allTables.sort()).toEqual(Object.keys(HEALTH_SCHEMA_ENCRYPTION).sort());

    const specMap = new Map(HEALTH_TABLE_CRYPTO_SPECS.map((s) => [s.table, s]));
    for (const [table, schemaSpec] of Object.entries(HEALTH_SCHEMA_ENCRYPTION)) {
      if (table === 'source_documents') continue;
      const spec = specMap.get(table);
      expect(spec, `Thiếu spec cho ${table}`).toBeDefined();
      expect(spec!.ownerCol).toBe(schemaSpec.ownerColumn);

      const expectedEnc = Object.entries(schemaSpec.columns)
        .filter(([, cls]) => cls === 'enc1')
        .map(([col]) => col)
        .sort();
      const actualEnc = [...spec!.textCols, ...spec!.numCols, ...spec!.jsonCols].sort();
      expect(actualEnc, `${table} enc1 cols`).toEqual(expectedEnc);

      const expectedHmac = Object.entries(schemaSpec.columns)
        .filter(([, cls]) => cls === 'hmac1')
        .map(([col]) => col);
      expect(spec!.blindIndex ? [spec!.blindIndex.targetCol] : [], `${table} hmac1`).toEqual(expectedHmac);
    }
  });

  it('TC-950/TC-952: parseRotateDekArgs và parseVerifyEncryptionArgs kiểm đúng cờ hợp lệ và từ chối sai', () => {
    const familyId = '11111111-1111-4111-8111-111111111111';
    expect(parseRotateDekArgs(['--family-id', familyId])).toEqual({ familyId });
    expect(parseRotateDekArgs([`--family-id=${familyId}`])).toEqual({ familyId });
    expect(() => parseRotateDekArgs([])).toThrow();
    expect(() => parseRotateDekArgs(['--family-id', 'not-uuid'])).toThrow();
    expect(() => parseRotateDekArgs(['--family-id', familyId, '--unknown'])).toThrow();

    expect(parseVerifyEncryptionArgs([])).toEqual({ enforceChecks: false, purgeOrphans: false });
    expect(parseVerifyEncryptionArgs(['--enforce-checks', '--purge-orphans'])).toEqual({
      enforceChecks: true,
      purgeOrphans: true,
    });
    expect(() => parseVerifyEncryptionArgs(['--bad-flag'])).toThrow();
  });

  it('TC-950: loadOpsDbAndCryptoConfig ưu tiên HEALTH_DATA_MASTER_KEYS_FILE, fail-fast thiếu URL hoặc trùng secret', () => {
    const dir = mkdtempSync(join(tmpdir(), 'angia-ops-cfg-'));
    try {
      const file = join(dir, 'keys');
      writeFileSync(file, `${K2},${K1}\n`, { mode: 0o400 });
      const loaded = loadOpsDbAndCryptoConfig({
        DATABASE_OWNER_URL: 'postgresql://owner:pw@127.0.0.1:5432/angia_test',
        HEALTH_DATA_MASTER_KEYS_FILE: file,
        HEALTH_DATA_MASTER_KEYS: K1,
      });
      expect(loaded.masterKeys.active.kekId).toBe('k2');
      expect(loaded.databaseOwnerUrl).toContain('postgresql://');

      expect(() =>
        loadOpsDbAndCryptoConfig({
          HEALTH_DATA_MASTER_KEYS: K1,
        }),
      ).toThrow();

      expect(() =>
        loadOpsDbAndCryptoConfig({
          DATABASE_OWNER_URL: 'postgresql://owner:pw@127.0.0.1:5432/angia_test',
          HEALTH_DATA_MASTER_KEYS: K1,
          SESSION_COOKIE_SECRET: Buffer.alloc(32, 0x11).toString('base64'),
        }),
      ).toThrow(EncryptionConfigError);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
