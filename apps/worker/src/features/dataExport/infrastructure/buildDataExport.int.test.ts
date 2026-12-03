import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_MAGIC,
  decryptAngiae01ExportToBuffer,
  loadHealthMasterKeys,
  unwrapExportDek,
} from '@angia/crypto';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createWorkerFamilyObjectKeyProvider } from '@src/shared/crypto/loadWorkerFamilyCrypto.js';
import { createSanitizePgFixture } from '@src/shared/test/createSanitizePgFixture.test-helper.js';
import { encryptTestS3Image, seedDataExport } from '@src/shared/test/seedDataExport.test-helper.js';
import { createMemoryExportS3 } from '@src/shared/test/createMemoryExportS3.test-helper.js';
import { buildDataExport } from '../application/buildDataExport.js';
import { createDataExportRepository } from './createDataExportRepository.js';
import { createExportArchive } from './createExportArchive.js';
import { createExportImageReader } from './createExportImageReader.js';

const masterKeys = loadHealthMasterKeys({
  masterKeysEnv: `k1:${Buffer.alloc(32, 0x44).toString('base64')}`,
});

let fixture: Awaited<ReturnType<typeof createSanitizePgFixture>>;
let seed: Awaited<ReturnType<typeof seedDataExport>>;
beforeAll(async () => {
  fixture = await createSanitizePgFixture();
  seed = await seedDataExport(fixture.owner, masterKeys);
});
afterAll(async () => {
  await fixture?.close();
});

async function run(profileId: string | null = null) {
  const exportId = randomUUID();
  await fixture.owner.query(`INSERT INTO data_exports(id,account_id,profile_id) VALUES ($1,$2,$3)`, [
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
  const deps = {
    repository: createDataExportRepository(fixture.pool, masterKeys),
    archive: createExportArchive(s3.client, 'bucket', masterKeys),
    images: createExportImageReader(
      s3.client,
      'bucket',
      createWorkerFamilyObjectKeyProvider(fixture.pool, masterKeys),
    ),
  };
  const outcome = await buildDataExport(deps, exportId);
  const row = (await fixture.owner.query(`SELECT * FROM data_exports WHERE id=$1`, [exportId])).rows[0];
  const objectKey = `exports/${exportId}.zip`;
  const raw = s3.objects.get(objectKey);
  let zip: Record<string, Uint8Array> = {};
  if (raw && row?.kek_id && row?.wrapped_key) {
    const key = unwrapExportDek(masterKeys, { exportId, kekId: row.kek_id, wrappedKey: row.wrapped_key });
    const decrypted = await decryptAngiae01ExportToBuffer({
      source: Readable.from([raw]),
      exportId,
      objectKey,
      key,
    });
    zip = unzipSync(decrypted);
  }
  return { exportId, outcome, row, raw, zip, s3, deps };
}
function assertOnlyProfile(zip: Record<string, Uint8Array>, target: typeof seed.mother) {
  expect(Object.keys(zip).sort()).toEqual(
    ['account.json', `profile-${target.id}.json`, `images/${target.id}/${target.documentId}.jpg`].sort(),
  );
  const content = Object.values(zip)
    .map((bytes) => strFromU8(bytes))
    .join('\n');
  for (const profile of [seed.mother, seed.father, seed.child, seed.foreign].filter(
    (p) => p.id !== target.id && p.id !== seed.mother.id,
  )) {
    for (const secret of [profile.id, profile.marker, profile.documentId, profile.legalRef])
      expect(content).not.toContain(secret);
  }
  for (const forbidden of [
    'password_hash',
    'argon2id',
    'image_key',
    'sha256',
    'family_id',
    'image_sha256',
    'location_hmac',
    'enc1.',
    'hmac1.',
  ]) {
    // account.json giữ family_id theo SPEC-072; dữ liệu hồ sơ loại family_id và không sót bản mã.
    const text = forbidden === 'family_id' ? strFromU8(zip[`profile-${target.id}.json`]!) : content;
    expect(text).not.toContain(forbidden);
  }
  const profile = JSON.parse(strFromU8(zip[`profile-${target.id}.json`]!));
  expect(profile.health_profiles).toMatchObject({ id: target.id, display_name: target.marker });
  expect(profile.prescriptions).toHaveLength(1);
  expect(profile.prescriptions[0].facility).toBe(target.marker);
  expect(profile.prescription_items).toHaveLength(1);
  expect(profile.prescription_items[0].name).toBe(target.marker);
  expect(profile.measurements).toHaveLength(1);
  expect(profile.measurements[0].glucose_value).toBe(5.7);
  expect(profile.temperature_readings).toHaveLength(1);
  expect(profile.temperature_readings[0].celsius).toBe(37.1);
  expect(profile.lab_results[0]).toMatchObject({ test_name: target.marker, value: '6.4' });
  expect(profile.pain_issues[0]).toMatchObject({ region: 'knee', side: 'left', title: target.marker });
  expect(profile.pain_entries[0]).toMatchObject({ level: 5, note: target.marker });
  expect(profile.exercise_notes[0]).toMatchObject({ name: target.marker });
  expect(Buffer.from(zip[`images/${target.id}/${target.documentId}.jpg`]!)).toEqual(
    Buffer.from(target.marker),
  );
}
it('TC-819 & TC-949: self chỉ xuất Mẹ, giải mã ZIP + ảnh ANGIAE01 kèm wrapped_key và chạy lại bỏ qua', async () => {
  const result = await run();
  expect(result.outcome).toBe('ready');
  expect(Buffer.from(result.raw!.subarray(0, 8)).equals(ANGIAE01_MAGIC)).toBe(true);
  expect(result.s3.contentTypes.get(`exports/${result.exportId}.zip`)).toBe(ANGIAE01_CONTENT_TYPE);
  expect(Buffer.from(result.raw!).toString('utf8')).not.toContain(seed.mother.marker);
  expect(result.row.kek_id).toBe('k1');
  expect(Buffer.from(result.row.wrapped_key).byteLength).toBe(60);
  assertOnlyProfile(result.zip, seed.mother);
  const account = JSON.parse(strFromU8(result.zip['account.json']!));
  expect(account.id).toBe(seed.mother.accountId);
  expect(account.legal_acceptances).toEqual([
    expect.objectContaining({ kind: 'terms', version: seed.versionId }),
  ]);
  expect(result.row.status).toBe('ready');
  expect(result.row.object_key).toBe(`exports/${result.exportId}.zip`);
  expect(Math.abs(result.row.expires_at.getTime() - Date.now() - 86400000)).toBeLessThan(30000);
  expect(await buildDataExport(result.deps, result.exportId)).toBe('skipped');
  expect(result.s3.state.creates).toBe(1);
  const role = (
    await fixture.pool.query(`SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user`)
  ).rows[0];
  expect(role).toEqual({ rolsuper: false, rolbypassrls: false });
});
it('TC-820: main chỉ xuất hồ sơ Bé không liên kết', async () => {
  const result = await run(seed.child.id);
  expect(result.outcome).toBe('ready');
  assertOnlyProfile(result.zip, seed.child);
  expect(strFromU8(result.zip[`profile-${seed.child.id}.json`]!)).not.toContain(seed.mother.id);
});
it('TC-821: main không xuất hồ sơ Bố liên kết tài khoản khác', async () => {
  const result = await run(seed.father.id);
  expect(result.outcome).toBe('failed');
  expect(result.row.status).toBe('failed');
  expect(result.row.object_key).toBeNull();
  expect(result.row.kek_id).toBeNull();
  expect(result.row.wrapped_key).toBeNull();
  expect(result.s3.state.creates).toBe(0);
});
it('TC-821: không xuất hồ sơ nhà khác', async () => {
  const result = await run(seed.foreign.id);
  expect(result.outcome).toBe('failed');
  expect(result.s3.state.creates).toBe(0);
});
it('TC-822: self xuất được hồ sơ withdrawn', async () => {
  await fixture.owner.query(
    `UPDATE health_profiles SET consent_status='withdrawn',consent_withdrawn_at=now() WHERE id=$1`,
    [seed.mother.id],
  );
  try {
    const result = await run();
    expect(result.outcome).toBe('ready');
    assertOnlyProfile(result.zip, seed.mother);
  } finally {
    await fixture.owner.query(
      `UPDATE health_profiles SET consent_status='pending',consent_withdrawn_at=NULL WHERE id=$1`,
      [seed.mother.id],
    );
  }
});
it('TC-819: self không nhà chỉ có account.json, phạm vi tính lại lúc chạy', async () => {
  await fixture.owner.query(
    `UPDATE accounts SET health_profile_id=NULL,family_id=NULL,family_role=NULL WHERE id=$1`,
    [seed.mother.accountId],
  );
  try {
    const result = await run();
    expect(result.outcome).toBe('ready');
    expect(Object.keys(result.zip)).toEqual(['account.json']);
  } finally {
    await fixture.owner.query(
      `UPDATE accounts SET family_id=$2,family_role='main',health_profile_id=$3 WHERE id=$1`,
      [seed.mother.accountId, seed.familyId, seed.mother.id],
    );
  }
});
