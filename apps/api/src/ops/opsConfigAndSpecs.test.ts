import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANGIAE01_CONTENT_TYPE,
  buildAngiae01ObjectAadPrefix,
  createFamilyEnvelopeCrypto,
  deriveFamilySubkeys,
  encryptBytesToAngiae01,
  EncryptionConfigError,
  generateFamilyDek,
  loadHealthMasterKeys,
} from '@angia/crypto';
import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { createOpsTestS3Client } from '@src/shared/test/createOpsTestS3Client.js';
import { HEALTH_SCHEMA_ENCRYPTION } from '@src/shared/test/expectedHealthSchemaEncryption.js';
import { HEALTH_TABLE_CRYPTO_SPECS } from './healthTableCryptoSpecs.js';
import {
  loadOpsDbAndCryptoConfig,
  parseBackupS3Args,
  parseRotateDekArgs,
  parseVerifyEncryptionArgs,
} from './loadOpsConfig.js';
import { verifyS3BucketEncryption } from './verifyS3BucketEncryption.js';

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

    expect(parseBackupS3Args(['--export'])).toEqual({ mode: 'export' });
    expect(parseBackupS3Args(['--restore'])).toEqual({ mode: 'restore' });
    expect(() => parseBackupS3Args([])).toThrow();
    expect(() => parseBackupS3Args(['--export', '--restore'])).toThrow();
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

  it('TC-952: verifyS3BucketEncryption xác thực toàn luồng GCM/AAD, phát hiện thiếu object và chỉ abort multipart khi --purge-orphans', async () => {
    const familyId = '11111111-1111-4111-8111-111111111111';
    const okKey = `families/${familyId}/profiles/p1/documents/d1/images/ok.jpg`;
    const tamperedTailKey = `families/${familyId}/profiles/p1/documents/d2/images/tampered.jpg`;
    const missingKey = `families/${familyId}/profiles/p1/documents/d3/images/missing.jpg`;
    const dek = generateFamilyDek();
    const subkeys = deriveFamilySubkeys(dek, familyId, 1);
    const envelope = createFamilyEnvelopeCrypto(familyId, [subkeys], 1);
    const s3 = createOpsTestS3Client();
    s3.objects.set(okKey, {
      body: encryptBytesToAngiae01(
        { dekVersion: 1, key: subkeys.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, okKey) },
        Buffer.alloc(128_000, 0xab),
      ),
      contentType: ANGIAE01_CONTENT_TYPE,
    });
    const tamperedBytes = Buffer.from(
      encryptBytesToAngiae01(
        {
          dekVersion: 1,
          key: subkeys.objKey,
          aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, tamperedTailKey),
        },
        Buffer.alloc(128_000, 0xcd),
      ),
    );
    // Hỏng đúng 1 byte ở cuối chunk sau offset 42 -> header hợp lệ nhưng tag GCM cuối sai.
    tamperedBytes[tamperedBytes.byteLength - 1]! ^= 0xff;
    s3.objects.set(tamperedTailKey, { body: tamperedBytes, contentType: ANGIAE01_CONTENT_TYPE });
    s3.multiparts.push({ Key: 'families/a/part.bin', UploadId: 'u-live' });
    dek.fill(0);

    const getCalls: Array<{ key: string | undefined; range: string | undefined }> = [];
    const wrappedS3 = {
      send: async (cmd: unknown) => {
        if (cmd instanceof GetObjectCommand) {
          getCalls.push({ key: cmd.input.Key, range: cmd.input.Range });
        }
        return s3.client.send(cmd as never);
      },
    } as unknown as S3Client;

    const dryAudit = await verifyS3BucketEncryption({
      s3: wrappedS3,
      bucket: 'b',
      masterKeys: loadHealthMasterKeys({ masterKeysEnv: K1 }),
      envelopes: new Map([[familyId, envelope]]),
      referencedDocKeys: new Set([okKey, tamperedTailKey, missingKey]),
      readyExportsByKey: new Map(),
      purgeOrphans: false,
    });

    expect(dryAudit).toEqual({
      totalScanned: 2,
      unencryptedObjects: 1,
      missingReferencedObjects: [missingKey],
      orphanObjects: [],
      abortedMultipartUploads: 0,
    });
    expect(s3.multiparts).toHaveLength(1);
    expect(getCalls).toEqual([
      { key: okKey, range: undefined },
      { key: tamperedTailKey, range: undefined },
    ]);

    const purgeAudit = await verifyS3BucketEncryption({
      s3: wrappedS3,
      bucket: 'b',
      masterKeys: loadHealthMasterKeys({ masterKeysEnv: K1 }),
      envelopes: new Map([[familyId, envelope]]),
      referencedDocKeys: new Set([okKey]),
      readyExportsByKey: new Map(),
      purgeOrphans: true,
    });
    expect(purgeAudit.abortedMultipartUploads).toBe(1);
    expect(s3.multiparts).toEqual([]);
  });
});
