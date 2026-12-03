import { createSecretKey, randomBytes, randomUUID } from 'node:crypto';
import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_EXPORT_DEK_VERSION,
  buildAngiae01ExportAadPrefix,
  encryptBytesToAngiae01,
  generateExportDek,
  loadHealthMasterKeys,
  wrapExportDek,
} from '@angia/crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sealProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const K1_SPEC = `k1:${Buffer.alloc(32, 0x11).toString('base64')}`;
const K2_SPEC = `k2:${Buffer.alloc(32, 0x22).toString('base64')}`;
const ringK1 = loadHealthMasterKeys({ masterKeysEnv: K1_SPEC });
const ringRotated = loadHealthMasterKeys({ masterKeysEnv: `${K2_SPEC},${K1_SPEC}` });
const path = '/api/me/data-exports';

describe('E34-S1-T3 (TC-949, TC-955): khóa export_dek và hiệu lực gói xuất trên PostgreSQL thật', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp('http://localhost:5173', { healthDataMasterKeys: ringRotated });
  });
  afterAll(async () => {
    await t?.stop();
  });

  const seedEncryptedExport = async (
    accountId: string,
    profileId: string | null,
    kekRing = ringK1,
    plain = randomBytes(128),
  ) => {
    const id = randomUUID();
    const objectKey = `exports/${id}.zip`;
    const dek = generateExportDek();
    const wrapped = wrapExportDek(kekRing, { exportId: id, dek });
    await t.owner.query(
      `INSERT INTO data_exports(id,account_id,profile_id,status,object_key,expires_at,kek_id,wrapped_key)
       VALUES($1,$2,$3,'ready',$4,now()+interval '24 hours',$5,$6)`,
      [id, accountId, profileId, objectKey, wrapped.kekId, wrapped.wrappedKey],
    );
    const encrypted = encryptBytesToAngiae01(
      {
        dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
        key: createSecretKey(dek),
        aadPrefixBytes: buildAngiae01ExportAadPrefix(id, objectKey),
      },
      plain,
    );
    t.objects.set(objectKey, { body: encrypted, contentType: ANGIAE01_CONTENT_TYPE });
    return { id, objectKey, plain, encrypted };
  };

  it('TC-949: thiếu kek_id trả 503 ERR_ENCRYPTION_KEY_UNAVAILABLE; sửa ciphertext làm hỏng stream', async () => {
    const familyId = await t.family();
    const user = await t.session(familyId);
    const missingRing = loadHealthMasterKeys({
      masterKeysEnv: `k_missing:${Buffer.alloc(32, 0x99).toString('base64')}`,
    });
    const missingId = (await seedEncryptedExport(user.accountId, null, missingRing)).id;
    const res503 = await t.call(user, 'GET', `${path}/${missingId}/file`);
    expect(res503.status).toBe(503);
    expect(res503.headers.get('cache-control')).toBe('no-store');
    expect(await res503.json()).toMatchObject({ error: { code: 'ERR_ENCRYPTION_KEY_UNAVAILABLE' } });

    const { id, objectKey, encrypted } = await seedEncryptedExport(user.accountId, null, ringK1);
    const tampered = Buffer.from(encrypted);
    tampered[tampered.byteLength - 1]! ^= 0xff;
    t.objects.set(objectKey, { body: tampered, contentType: ANGIAE01_CONTENT_TYPE });
    const streamRes = await t.call(user, 'GET', `${path}/${id}/file`);
    expect(streamRes.status).toBe(200);
    await expect(streamRes.arrayBuffer()).rejects.toThrow();
  });

  it('TC-955: xoay KEK k1 -> k2 vẫn giải mã gói xuất cũ bọc dưới k1', async () => {
    const familyId = await t.family();
    const main = await t.session(familyId);
    const { id, plain } = await seedEncryptedExport(main.accountId, null, ringK1);
    const res = await t.call(main, 'GET', `${path}/${id}/file`);
    expect(res.status).toBe(200);
    expect(Buffer.from(await res.arrayBuffer()).equals(plain)).toBe(true);
  });

  const seedProfile = async (familyId: string, name: string, birthYear: number) => {
    const id = randomUUID();
    const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
    await t.owner.query(
      `INSERT INTO health_profiles(id,family_id,display_name,birth_year) VALUES($1,$2,$3,$4)`,
      [
        id,
        familyId,
        sealProfileText(crypto, familyId, id, 'display_name', name),
        sealProfileText(crypto, familyId, id, 'birth_year', String(birthYear)),
      ],
    );
    return id;
  };

  it('TC-955: xóa hồ sơ xóa luôn gói xuất liên kết/profileId và trả 404', async () => {
    const familyId = await t.family();
    const main = await t.session(familyId);
    const childId = await seedProfile(familyId, 'Bé An', 2021);
    const member = await t.session(familyId, 'member');
    await t.owner.query('UPDATE accounts SET health_profile_id=$2 WHERE id=$1', [member.accountId, childId]);
    await t.owner.query('UPDATE accounts SET health_profile_id=NULL WHERE id=$1', [member.accountId]);
    const memberExport = await seedEncryptedExport(main.accountId, childId, ringK1);

    const linkedProfileId = await seedProfile(familyId, 'Bố', 1990);
    const linked = await t.session(familyId, 'member');
    await t.owner.query('UPDATE accounts SET health_profile_id=$2 WHERE id=$1', [
      linked.accountId,
      linkedProfileId,
    ]);
    const selfExport = await seedEncryptedExport(linked.accountId, null, ringK1);

    await t.owner.query('UPDATE accounts SET health_profile_id=NULL WHERE id=$1', [linked.accountId]);
    expect(
      (await t.call(main, 'DELETE', `/api/health-profiles/${childId}`, { confirmName: 'Bé An' })).status,
    ).toBe(204);
    expect((await t.call(main, 'GET', `${path}/${memberExport.id}/file`)).status).toBe(404);
    expect((await t.owner.query('SELECT 1 FROM data_exports WHERE id=$1', [memberExport.id])).rowCount).toBe(
      0,
    );

    await t.owner.query('UPDATE accounts SET health_profile_id=$2 WHERE id=$1', [
      linked.accountId,
      linkedProfileId,
    ]);
    expect(
      (await t.call(main, 'DELETE', `/api/health-profiles/${linkedProfileId}`, { confirmName: 'Bố' })).status,
    ).toBe(204);
    expect((await t.call(linked, 'GET', `${path}/${selfExport.id}/file`)).status).toBe(404);
    expect((await t.owner.query('SELECT 1 FROM data_exports WHERE id=$1', [selfExport.id])).rowCount).toBe(0);
  });

  it('TC-955: mất quyền main hoặc hồ sơ liên kết người khác → xóa gói xuất và trả 404 trước giải mã', async () => {
    const familyId = await t.family();
    const main = await t.session(familyId);
    const childId = await seedProfile(familyId, 'Con', 2020);
    const { id } = await seedEncryptedExport(main.accountId, childId, ringK1);
    await t.owner.query(`UPDATE accounts SET family_role='member' WHERE id=$1`, [main.accountId]);
    const res = await t.call(main, 'GET', `${path}/${id}/file`);
    expect(res.status).toBe(404);
    expect((await t.owner.query('SELECT 1 FROM data_exports WHERE id=$1', [id])).rowCount).toBe(0);
  });
});
