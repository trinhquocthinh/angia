import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import {
  buildFamilyEnvelopeFromRows,
  decryptAngiae01ExportToBuffer,
  decryptAngiae01StreamToBuffer,
  EncryptionKeyUnavailableError,
  loadHealthMasterKeys,
  parseAngiae01Header,
  unwrapExportDek,
  unwrapFamilyDek,
} from '@angia/crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '@src/shared/db/runMigrations.js';
import { createOpsTestS3Client } from '@src/shared/test/createOpsTestS3Client.js';
import {
  seedOpsFamilyFixtures,
  simulatePartialDekRotation,
} from '@src/shared/test/seedOpsRotationFixtures.js';
import { startTestDatabase, type TestDatabase } from '@src/shared/test/startTestDatabase.js';
import { envelopeToObjectKeyProvider } from './keyAdminSession.js';
import { rotateDek } from './rotateDek.js';
import { rotateKek } from './rotateKek.js';

const K1 = `k1:${Buffer.alloc(32, 0x11).toString('base64')}`;
const K2 = `k2:${Buffer.alloc(32, 0x22).toString('base64')}`;
const ringK1 = loadHealthMasterKeys({ masterKeysEnv: K1 });
const ringRotated = loadHealthMasterKeys({ masterKeysEnv: `${K2},${K1}` });
const ringK2Only = loadHealthMasterKeys({ masterKeysEnv: K2 });

describe('TC-950 & TC-951: xoay KEK/DEK bằng role _key_admin & Crypto-Shredding (SPEC-087)', () => {
  let db: TestDatabase;
  let owner: pg.Client;

  beforeAll(async () => {
    db = await startTestDatabase();
    await runMigrations(db.ownerUrl);
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
  });

  afterAll(async () => {
    await owner?.end();
    await db?.container.stop();
  });

  it('TC-950: ops:rotate-kek (k1->k2) gỡ k1 vẫn giải mã DB & ZIP; ops:rotate-dek tăng dek_version và mã hóa lại nhà A', async () => {
    const s3 = createOpsTestS3Client();
    const famA = await seedOpsFamilyFixtures(owner, s3, ringK1, 'Nhà A');
    const famB = await seedOpsFamilyFixtures(owner, s3, ringK1, 'Nhà B');

    const kekRes = await rotateKek({ client: owner, masterKeys: ringRotated });
    expect(kekRes).toEqual({ targetKekId: 'k2', familyKeysRotated: 2, dataExportsRotated: 2 });
    expect(await rotateKek({ client: owner, masterKeys: ringRotated })).toEqual({
      targetKekId: 'k2',
      familyKeysRotated: 0,
      dataExportsRotated: 0,
    });

    const expRow = (
      await owner.query<{ kek_id: string; wrapped_key: Buffer }>(
        'SELECT kek_id, wrapped_key FROM data_exports WHERE id=$1',
        [famA.exportId],
      )
    ).rows[0]!;
    expect(expRow.kek_id).toBe('k2');
    const expDek = unwrapExportDek(ringK2Only, {
      exportId: famA.exportId,
      kekId: expRow.kek_id,
      wrappedKey: expRow.wrapped_key,
    });
    expect(
      await decryptAngiae01ExportToBuffer({
        source: Readable.from([s3.objects.get(famA.exportKey)!.body]),
        exportId: famA.exportId,
        objectKey: famA.exportKey,
        key: expDek,
      }),
    ).toEqual(famA.zipBytes);

    const dekRes = await rotateDek({
      client: owner,
      s3: s3.client,
      bucket: 'b',
      masterKeys: ringK2Only,
      familyId: famA.familyId,
    });
    expect(dekRes).toMatchObject({ familyId: famA.familyId, previousVersion: 1, newVersion: 2 });
    expect(dekRes.rowsReencrypted).toBeGreaterThanOrEqual(4);
    expect(dekRes.objectsReencrypted).toBe(1);

    const keyStates = (
      await owner.query<{ dek_version: number; state: string; kek_id: string }>(
        'SELECT dek_version, state, kek_id FROM family_data_keys WHERE family_id=$1 ORDER BY dek_version',
        [famA.familyId],
      )
    ).rows;
    expect(keyStates).toEqual([
      { dek_version: 1, state: 'retired', kek_id: 'k2' },
      { dek_version: 2, state: 'active', kek_id: 'k2' },
    ]);
    const famBKeys = (
      await owner.query('SELECT dek_version, state FROM family_data_keys WHERE family_id=$1', [famB.familyId])
    ).rows;
    expect(famBKeys).toEqual([{ dek_version: 1, state: 'active' }]);

    const itemRow = (
      await owner.query<{ name: string; name_normalized: string }>(
        'SELECT name, name_normalized FROM prescription_items WHERE id=$1',
        [famA.itemId],
      )
    ).rows[0]!;
    expect(itemRow.name).toMatch(/^enc1\.2\./);
    expect(parseAngiae01Header(s3.objects.get(famA.imgKey)!.body.subarray(0, 26)).dekVersion).toBe(2);

    const envA = buildFamilyEnvelopeFromRows(
      ringK2Only,
      famA.familyId,
      (
        await owner.query(
          'SELECT family_id AS "familyId", dek_version AS "dekVersion", state, wrapping_mode AS "wrappingMode", kek_id AS "kekId", wrapped_dek AS "wrappedDek" FROM family_data_keys WHERE family_id=$1',
          [famA.familyId],
        )
      ).rows,
    );
    expect(
      envA.openColumn(
        {
          familyId: famA.familyId,
          ownerId: famA.rxId,
          table: 'prescription_items',
          rowId: famA.itemId,
          column: 'name',
        },
        itemRow.name,
      ),
    ).toBe('Amlodipin 5mg');
    expect(itemRow.name_normalized).toBe(
      envA.blindIndex('prescription_items', 'name_normalized', 'Amlodipin 5mg'),
    );
    expect(
      await decryptAngiae01StreamToBuffer({
        source: Readable.from([s3.objects.get(famA.imgKey)!.body]),
        familyId: famA.familyId,
        objectKey: famA.imgKey,
        keyProvider: envelopeToObjectKeyProvider(envA),
      }),
    ).toEqual(famA.imgBytes);

    // Giả lập crash giữa chừng khi v2 đã sang decrypt_only và v3 active vừa tạo -> rotateDek phải resume idempotent.
    await simulatePartialDekRotation(owner, ringK2Only, famA.familyId, 2, 3);
    const resumed = await rotateDek({
      client: owner,
      s3: s3.client,
      bucket: 'b',
      masterKeys: ringK2Only,
      familyId: famA.familyId,
    });
    expect(resumed).toMatchObject({ familyId: famA.familyId, previousVersion: 2, newVersion: 3 });
    expect(
      (
        await owner.query(
          'SELECT dek_version, state FROM family_data_keys WHERE family_id=$1 ORDER BY dek_version',
          [famA.familyId],
        )
      ).rows,
    ).toEqual([
      { dek_version: 1, state: 'retired' },
      { dek_version: 2, state: 'retired' },
      { dek_version: 3, state: 'active' },
    ]);
  });

  it('TC-951: finalize_family_deletion xóa ngay family_data_keys & data_exports; snapshot cũ sau hủy KEK k1 không giải mã được', async () => {
    const s3 = createOpsTestS3Client();
    const famC = await seedOpsFamilyFixtures(owner, s3, ringK1, 'Nhà C bị xóa');
    const snapKey = (
      await owner.query<{ dek_version: number; kek_id: string; wrapped_dek: Buffer }>(
        'SELECT dek_version, kek_id, wrapped_dek FROM family_data_keys WHERE family_id=$1',
        [famC.familyId],
      )
    ).rows[0]!;
    const snapExport = (
      await owner.query<{ kek_id: string; wrapped_key: Buffer }>(
        'SELECT kek_id, wrapped_key FROM data_exports WHERE id=$1',
        [famC.exportId],
      )
    ).rows[0]!;
    const snapCipher = (
      await owner.query<{ display_name: string }>('SELECT display_name FROM health_profiles WHERE id=$1', [
        famC.profileId,
      ])
    ).rows[0]!.display_name;
    const snapS3Obj = Buffer.from(s3.objects.get(famC.imgKey)!.body);
    const reqId = randomUUID();
    await owner.query(
      `INSERT INTO family_deletion_requests(id,family_id,requested_by,status,created_at,execute_at)
       VALUES($1,$2,$3,'pending',now()-interval '2 minutes',now()-interval '1 minute')`,
      [reqId, famC.familyId, famC.accountId],
    );

    await owner.query('DELETE FROM health_profiles WHERE family_id=$1', [famC.familyId]);
    await owner.query('SELECT public.finalize_family_deletion($1)', [reqId]);
    expect(
      (await owner.query('SELECT 1 FROM family_data_keys WHERE family_id=$1', [famC.familyId])).rowCount,
    ).toBe(0);
    expect((await owner.query('SELECT 1 FROM data_exports WHERE id=$1', [famC.exportId])).rowCount).toBe(0);

    expect(
      unwrapFamilyDek(ringRotated, {
        familyId: famC.familyId,
        dekVersion: snapKey.dek_version,
        kekId: snapKey.kek_id,
        wrappedDek: snapKey.wrapped_dek,
      }),
    ).toHaveLength(32);

    await rotateKek({ client: owner, masterKeys: ringRotated });
    expect(() =>
      unwrapFamilyDek(ringK2Only, {
        familyId: famC.familyId,
        dekVersion: snapKey.dek_version,
        kekId: snapKey.kek_id,
        wrappedDek: snapKey.wrapped_dek,
      }),
    ).toThrow(EncryptionKeyUnavailableError);
    expect(() =>
      unwrapExportDek(ringK2Only, {
        exportId: famC.exportId,
        kekId: snapExport.kek_id,
        wrappedKey: snapExport.wrapped_key,
      }),
    ).toThrow(EncryptionKeyUnavailableError);
    expect(snapCipher).toMatch(/^enc1\.1\./);
    expect(snapS3Obj.subarray(0, 8).toString('ascii')).toBe('ANGIAE01');
  });
});
