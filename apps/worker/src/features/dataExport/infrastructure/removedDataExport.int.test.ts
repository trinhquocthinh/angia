import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { decryptAngiae01ExportToBuffer, loadHealthMasterKeys, unwrapExportDek } from '@angia/crypto';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { createWorkerFamilyObjectKeyProvider } from '@src/shared/crypto/loadWorkerFamilyCrypto.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { createSanitizePgFixture } from '@src/shared/test/createSanitizePgFixture.test-helper.js';
import { encryptTestS3Image } from '@src/shared/test/seedDataExport.test-helper.js';
import { seedDataExportWindow } from '@src/shared/test/seedDataExportWindow.test-helper.js';
import { createMemoryExportS3 } from '@src/shared/test/createMemoryExportS3.test-helper.js';
import { buildDataExport } from '../application/buildDataExport.js';
import { createDataExportRepository } from './createDataExportRepository.js';
import { enterDataExportRole } from './enterDataExportRole.js';
import { createExportArchive } from './createExportArchive.js';
import { createExportImageReader } from './createExportImageReader.js';

const masterKeys = loadHealthMasterKeys({
  masterKeysEnv: `k1:${Buffer.alloc(32, 0x66).toString('base64')}`,
});

let fixture: Awaited<ReturnType<typeof createSanitizePgFixture>>;
let seed: Awaited<ReturnType<typeof seedDataExportWindow>>;
beforeAll(async () => {
  fixture = await createSanitizePgFixture();
  seed = await seedDataExportWindow(fixture.owner, masterKeys);
});
afterAll(async () => {
  await fixture?.close();
});
beforeEach(async () => {
  await fixture.owner.query('DELETE FROM removed_member_windows');
  await fixture.owner.query(
    `UPDATE accounts SET family_id=NULL,family_role=NULL,health_profile_id=NULL WHERE id=$1`,
    [seed.mother.accountId],
  );
});
async function addWindow(days: number, hours = 0) {
  const age = `${days * 24 + hours} hours`;
  await fixture.owner.query(
    `INSERT INTO removed_member_windows(account_id,family_id,health_profile_id,removed_at,expires_at)
     VALUES ($1,$2,$3,now()-$4::interval,now()-$4::interval+interval '168 hours')`,
    [seed.mother.accountId, seed.familyId, seed.mother.id, age],
  );
}
async function joinNewFamily() {
  await fixture.owner.query(
    `UPDATE accounts SET family_id=$2,family_role='main',health_profile_id=$3 WHERE id=$1`,
    [seed.mother.accountId, seed.otherFamilyId, seed.foreign.id],
  );
}
async function run(profileId: string | null = null) {
  const exportId = randomUUID();
  await fixture.owner.query('INSERT INTO data_exports(id,account_id,profile_id) VALUES ($1,$2,$3)', [
    exportId,
    seed.mother.accountId,
    profileId,
  ]);
  const s3 = createMemoryExportS3();
  for (const [profile, crypto] of [
    [seed.mother, seed.mainCrypto],
    [seed.father, seed.mainCrypto],
    [seed.child, seed.mainCrypto],
    [seed.foreign, seed.otherCrypto],
  ] as const) {
    s3.objects.set(profile.key, encryptTestS3Image(crypto, profile.key, profile.marker));
  }
  const outcome = await buildDataExport(
    {
      repository: createDataExportRepository(fixture.pool, masterKeys),
      archive: createExportArchive(s3.client, 'bucket', masterKeys),
      images: createExportImageReader(
        s3.client,
        'bucket',
        createWorkerFamilyObjectKeyProvider(fixture.pool, masterKeys),
      ),
    },
    exportId,
  );
  expect(outcome).toBe('ready');
  const row = (
    await fixture.owner.query('SELECT status,kek_id,wrapped_key FROM data_exports WHERE id=$1', [exportId])
  ).rows[0];
  expect(row.status).toBe('ready');
  const objectKey = `exports/${exportId}.zip`;
  const decrypted = await decryptAngiae01ExportToBuffer({
    source: Readable.from([s3.objects.get(objectKey)!]),
    exportId,
    objectKey,
    key: unwrapExportDek(masterKeys, { exportId, kekId: row.kek_id, wrappedKey: row.wrapped_key }),
  });
  return unzipSync(decrypted);
}
function profileFiles(profile: typeof seed.mother) {
  return [`profile-${profile.id}.json`, `images/${profile.id}/${profile.documentId}.jpg`];
}
it('TC-823 & TC-954: bị gỡ 3 ngày, không nhà, role _data_export giải mã family_data_keys, hồ sơ, ảnh và 3 bảng đồng thuận', async () => {
  await addWindow(3);
  const zip = await run();
  expect(Object.keys(zip).sort()).toEqual(['account.json', ...profileFiles(seed.mother)].sort());
  const text = strFromU8(zip[`profile-${seed.mother.id}.json`]!);
  const profile = JSON.parse(text);
  expect(profile.health_profiles).toMatchObject({
    consent_status: 'withdrawn',
    display_name: seed.mother.marker,
  });
  expect(profile.measurements).toHaveLength(1);
  expect(profile.measurements[0].glucose_value).toBe(5.7);
  expect(profile.prescription_items[0].name).toBe(seed.mother.marker);
  expect(profile.pain_issues[0]).toMatchObject({ region: 'knee', side: 'left', title: seed.mother.marker });
  expect(profile.consent_invitations).toEqual([
    expect.objectContaining({ respondent_name: seed.mother.marker }),
  ]);
  expect(profile.consent_legacy_attestations).toEqual([
    expect.objectContaining({ profile_id: seed.mother.id, basis: 'self' }),
  ]);
  expect(profile.profile_link_events).toEqual([
    expect.objectContaining({ action: 'unlink', actor_role: 'owner' }),
  ]);
  expect(Buffer.from(zip[`images/${seed.mother.id}/${seed.mother.documentId}.jpg`]!)).toEqual(
    Buffer.from(seed.mother.marker),
  );
  for (const forbidden of [
    'token_hash',
    'invited_by_account_id',
    'confirmed_by_account_id',
    'actor_account_id',
    'from_account_id',
    'to_account_id',
    'location_hmac',
    'enc1.',
    'hmac1.',
    seed.father.id,
    seed.father.marker,
    seed.child.id,
  ])
    expect(text).not.toContain(forbidden);

  // TC-954: kiểm trực tiếp role <owner>_data_export chỉ đọc được family_data_keys nhà cũ trong cửa sổ 7 ngày.
  const client = await fixture.pool.connect();
  try {
    await client.query('BEGIN');
    await enterDataExportRole(client, seed.mother.accountId);
    const oldKeys = await withFamilyScope(client, seed.familyId, (db) =>
      db.query('SELECT dek_version FROM family_data_keys WHERE family_id=$1', [seed.familyId]),
    );
    const foreignKeys = await withFamilyScope(client, seed.otherFamilyId, (db) =>
      db.query('SELECT dek_version FROM family_data_keys WHERE family_id=$1', [seed.otherFamilyId]),
    );
    expect(oldKeys.rows).toHaveLength(1);
    expect(foreignKeys.rows).toEqual([]);
    await client.query('ROLLBACK');
  } finally {
    client.release();
  }
});
it('TC-824 & TC-954: bị gỡ 8 ngày chỉ còn account.json và _data_export hết đọc family_data_keys', async () => {
  await addWindow(8);
  expect(Object.keys(await run())).toEqual(['account.json']);
  const client = await fixture.pool.connect();
  try {
    await client.query('BEGIN');
    await enterDataExportRole(client, seed.mother.accountId);
    const expiredKeys = await withFamilyScope(client, seed.familyId, (db) =>
      db.query('SELECT dek_version FROM family_data_keys WHERE family_id=$1', [seed.familyId]),
    );
    expect(expiredKeys.rows).toEqual([]);
    await client.query('ROLLBACK');
  } finally {
    client.release();
  }
});
it('TC-823: vào nhà mới, còn cửa sổ cũ, ZIP có cả hai hồ sơ và ảnh đúng nhà', async () => {
  await addWindow(3);
  await joinNewFamily();
  expect(Object.keys(await run()).sort()).toEqual(
    ['account.json', ...profileFiles(seed.mother), ...profileFiles(seed.foreign)].sort(),
  );
});
it('TC-823: scope profileId không xuất cửa sổ hồ sơ cũ', async () => {
  await addWindow(3);
  await joinNewFamily();
  const zip = await run(seed.foreign.id);
  expect(Object.keys(zip).sort()).toEqual(['account.json', ...profileFiles(seed.foreign)].sort());
  expect(strFromU8(zip[`profile-${seed.foreign.id}.json`]!)).not.toContain(seed.mother.id);
});
it('BR-080: xuất lúc 167 giờ giữ expires_at bằng hạn cửa sổ (1 giờ), không kéo dài thành 24 giờ', async () => {
  await addWindow(0, 167);
  await run();
  const { rows } = await fixture.owner.query<{
    window_exp_ms: number;
    export_exp_ms: number;
    remaining_hours: number;
  }>(
    `SELECT extract(epoch FROM w.expires_at)::float8 AS window_exp_ms,
            extract(epoch FROM e.expires_at)::float8 AS export_exp_ms,
            (extract(epoch FROM (e.expires_at - now())) / 3600.0)::float8 AS remaining_hours
     FROM data_exports e
     JOIN removed_member_windows w ON w.account_id = e.account_id
     WHERE e.account_id = $1 ORDER BY e.created_at DESC LIMIT 1`,
    [seed.mother.accountId],
  );
  expect(rows[0]!.export_exp_ms).toBeLessThanOrEqual(rows[0]!.window_exp_ms + 0.01);
  expect(rows[0]!.remaining_hours).toBeLessThanOrEqual(1.1);
});
