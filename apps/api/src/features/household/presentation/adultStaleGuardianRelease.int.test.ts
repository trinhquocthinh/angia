import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sealProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { seedMembershipProfile } from '@src/shared/test/seedMembershipProfile.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

describe('SPEC-070 & 0059: giải phóng giám hộ khi hồ sơ đã đủ 18 tuổi', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('gỡ/hạ/rời nhà của giám hộ duy nhất trên nhiều hồ sơ ≥18 tuổi thành công (204), còn trẻ <18 tuổi vẫn chặn 409', async () => {
    const family = await t.family();
    const owner = await t.session(family);
    const manager = await t.session(family);
    const adultYear = new Date().getFullYear() - 18;
    const minorYear = new Date().getFullYear() - 10;

    // Seed hai hồ sơ lúc chưa đủ 18, gắn manager làm giám hộ duy nhất, rồi nâng birth_year lên đủ 18 tuổi.
    const adult1 = await seedMembershipProfile(t, family, manager.accountId, minorYear);
    const adult2 = await seedMembershipProfile(t, family, manager.accountId, minorYear);
    const minor = await seedMembershipProfile(t, family, manager.accountId, minorYear);
    await t.owner.query(
      'INSERT INTO profile_guardians(health_profile_id,family_id,account_id) VALUES($1,$2,$3),($4,$2,$3),($5,$2,$3)',
      [adult1, family, manager.accountId, adult2, minor],
    );
    const crypto = await loadTestFamilyCrypto(t.owner, family, t.masterKeys);
    for (const adultId of [adult1, adult2]) {
      await t.owner.query('UPDATE health_profiles SET birth_year=$1 WHERE id=$2', [
        sealProfileText(crypto, family, adultId, 'birth_year', String(adultYear)),
        adultId,
      ]);
    }

    // Khi vẫn còn trẻ minor do manager giám hộ duy nhất, chỉ minor bị chặn ERR_LAST_GUARDIAN.
    const blocked = await t.call(owner, 'PATCH', `/api/family/members/${manager.accountId}`, {
      action: 'change_role',
      role: 'member',
    });
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({
      error: { code: 'ERR_LAST_GUARDIAN' },
    });

    // Thêm owner cùng giám hộ minor -> hai hồ sơ ≥18 tuổi còn lại chỉ có manager làm giám hộ vẫn gỡ được sạch.
    await t.owner.query(
      'INSERT INTO profile_guardians(health_profile_id,family_id,account_id) VALUES($1,$2,$3)',
      [minor, family, owner.accountId],
    );
    const demoted = await t.call(owner, 'PATCH', `/api/family/members/${manager.accountId}`, {
      action: 'change_role',
      role: 'member',
    });
    expect(demoted.status).toBe(204);
    expect(
      (
        await t.owner.query(
          'SELECT count(*)::int AS c FROM profile_guardians WHERE health_profile_id IN ($1,$2)',
          [adult1, adult2],
        )
      ).rows[0]!.c,
    ).toBe(0);
    expect(
      (await t.owner.query('SELECT account_id FROM profile_guardians WHERE health_profile_id=$1', [minor]))
        .rows,
    ).toEqual([{ account_id: owner.accountId }]);

    // Tương tự với đường tự rời nhà (leaveHouseholdInTx) của một main là giám hộ duy nhất của hồ sơ ≥18 tuổi.
    const leaver = await t.session(family);
    const adult3 = await seedMembershipProfile(t, family, leaver.accountId, minorYear);
    await t.owner.query(
      'INSERT INTO profile_guardians(health_profile_id,family_id,account_id) VALUES($1,$2,$3)',
      [adult3, family, leaver.accountId],
    );
    await t.owner.query('UPDATE health_profiles SET birth_year=$1 WHERE id=$2', [
      sealProfileText(crypto, family, adult3, 'birth_year', String(adultYear)),
      adult3,
    ]);
    const left = await t.call(leaver, 'POST', '/api/family/leave', {});
    expect(left.status).toBe(204);
    expect(
      (await t.owner.query('SELECT 1 FROM profile_guardians WHERE health_profile_id=$1', [adult3])).rowCount,
    ).toBe(0);
  });
});
