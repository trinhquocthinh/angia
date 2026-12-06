import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { sealProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import { randomUUID } from 'node:crypto';
import { familySchema } from '@angia/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';
import { seedAccount, seedSession } from '@src/shared/test/seedAuthFixtures.js';
import { householdInvitationFixture } from '@src/shared/test/householdInvitationFixture.js';

describe('SPEC-064: hồ sơ người lập nhà trong cùng transaction', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
    await t.owner.query(
      `INSERT INTO system_settings(key,value) VALUES('registration_open','true'::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
    );
  });
  afterAll(async () => {
    await t?.stop();
  });
  it.each([false, true])(
    'tạo đúng một hồ sơ tự đồng thuận, mã hóa và liên kết (lời mời=%s)',
    async (invited) => {
      const displayName = '  Nguyễn ' + 'A'.repeat(70) + '  ';
      const user = await seedSession(t.owner, await seedAccount(t.owner, { displayName }));
      let invitationToken: string | undefined;
      if (invited) {
        const admin = await seedSession(t.owner, await seedAccount(t.owner, { admin: true }));
        const response = await t.call(admin, 'POST', '/api/admin/founding-invitations', {
          kind: 'found_family',
        });
        expect(response.status).toBe(201);
        const { link } = (await response.json()) as { link: string };
        invitationToken = new URLSearchParams(new URL(link).hash.slice(1)).get('token')!;
      }
      const response = await t.call(user, 'POST', '/api/families', {
        name: 'Nhà Lan',
        birthYear: 1985,
        ...(invitationToken ? { invitationToken } : {}),
      });
      expect(response.status).toBe(201);
      const { id } = (await response.json()) as { id: string };
      const { rows } = await t.owner.query(
        'SELECT p.*,a.health_profile_id FROM health_profiles p JOIN accounts a ON a.id=$2 WHERE p.family_id=$1',
        [id, user.accountId],
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        health_profile_id: rows[0].id,
        consent_status: 'confirmed',
        consent_source: 'self',
        consent_basis: 'self',
        consent_confirmed_by: user.accountId,
        consent_confirmed_at: expect.any(Date),
      });
      expect(rows[0].display_name).not.toBe(displayName.trim().normalize('NFC').slice(0, 60));
      const profiles = await t.call(user, 'GET', '/api/health-profiles');
      expect(profiles.status).toBe(200);
      expect(await profiles.json()).toMatchObject([
        {
          id: rows[0].id,
          displayName: displayName.trim().normalize('NFC').slice(0, 60),
          birthYear: 1985,
          consentRespondentName: displayName.trim().normalize('NFC').slice(0, 60),
          hasLinkedAccount: true,
        },
      ]);
      expect(await (await t.call(user, 'GET', '/api/me')).json()).toMatchObject({
        account: { healthProfileId: rows[0].id },
      });
    },
  );
  it.each(['health_profiles', 'admin_audit_events'])(
    'lỗi ghi %s rollback cả nhà, khóa mã hóa và tài khoản',
    async (table) => {
      const user = await seedSession(t.owner, await seedAccount(t.owner));
      const keys = (await t.owner.query('SELECT family_id FROM family_data_keys ORDER BY family_id')).rows;
      const profilesBefore = (await t.owner.query('SELECT id FROM health_profiles ORDER BY id')).rows;
      await t.owner
        .query(`CREATE FUNCTION reject_creator_profile() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Lỗi thử'; END $$;
   CREATE TRIGGER reject_creator_profile BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION reject_creator_profile()`);
      try {
        expect(
          (await t.call(user, 'POST', '/api/families', { name: 'Nhà lỗi', birthYear: 1985 })).status,
        ).toBe(500);
      } finally {
        await t.owner.query(
          `DROP TRIGGER reject_creator_profile ON ${table}; DROP FUNCTION reject_creator_profile()`,
        );
      }
      expect((await t.owner.query('SELECT family_id FROM family_data_keys ORDER BY family_id')).rows).toEqual(
        keys,
      );
      expect((await t.owner.query('SELECT id FROM health_profiles ORDER BY id')).rows).toEqual(
        profilesBefore,
      );
      expect(
        (await t.owner.query('SELECT id FROM families WHERE owner_account_id=$1', [user.accountId])).rows,
      ).toEqual([]);
      expect(
        (
          await t.owner.query('SELECT family_id,health_profile_id FROM accounts WHERE id=$1', [
            user.accountId,
          ])
        ).rows,
      ).toEqual([{ family_id: null, health_profile_id: null }]);
      expect(
        (
          await t.owner.query('SELECT id FROM health_profiles WHERE consent_confirmed_by=$1', [
            user.accountId,
          ])
        ).rows,
      ).toEqual([]);
    },
  );
  it('vào nhà có sẵn bằng lời mời không tạo hoặc liên kết hồ sơ', async () => {
    const f = householdInvitationFixture(t);
    const invite = await f.issue();
    const user = await f.waiting();
    expect((await f.accept(user, invite.token)).status).toBe(204);
    expect(
      (await t.owner.query('SELECT id FROM health_profiles WHERE family_id=$1', [invite.familyId])).rows,
    ).toEqual([]);
    expect(await f.membership(user.accountId)).toMatchObject({ health_profile_id: null });
  });
  it('năm sinh tương lai trả 400 và không tạo nhà', async () => {
    const user = await seedSession(t.owner, await seedAccount(t.owner));
    const response = await t.call(user, 'POST', '/api/families', { name: 'Nhà', birthYear: 9999 });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_VALIDATION' } });
    expect(
      (await t.owner.query('SELECT id FROM families WHERE owner_account_id=$1', [user.accountId])).rows,
    ).toEqual([]);
  });
  it('TC-772: Chủ hộ nhà vừa tạo không đọc hồ sơ nhà khác bằng cookie cũ', async () => {
    const user = await seedSession(t.owner, await seedAccount(t.owner));
    const created = await t.call(user, 'POST', '/api/families', { name: 'Nhà Lan', birthYear: 1985 });
    expect(created.status).toBe(201);
    const ownFamily = familySchema.parse(await created.json());
    const seedProfile = async (familyId: string, displayName: string, profileId = randomUUID()) => {
      const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
      const name = sealProfileText(crypto, familyId, profileId, 'display_name', displayName);
      const year = sealProfileText(crypto, familyId, profileId, 'birth_year', '1990');
      const sql = 'INSERT INTO health_profiles(id,family_id,display_name,birth_year) VALUES($1,$2,$3,$4)';
      await t.owner.query(sql, [profileId, familyId, name, year]);
      return profileId;
    };
    const ownProfile = await seedProfile(ownFamily.id, 'Của nhà');
    await confirmConsentByAttestation(t, user, ownProfile);
    expect((await t.call(user, 'GET', `/api/health-profiles/${ownProfile}/measurements`)).status).toBe(200);
    const id = await seedProfile(await t.family(), 'Hồ sơ');
    await expectCrossFamilyDenied(
      () => t.call(user, 'GET', `/api/health-profiles/${id}/measurements`),
      () => t.call(user, 'GET', `/api/health-profiles/${randomUUID()}/measurements`),
    );
  });
});
