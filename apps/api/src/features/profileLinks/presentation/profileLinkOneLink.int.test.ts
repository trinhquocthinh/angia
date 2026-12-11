import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedAccount, seedSession } from '@src/shared/test/seedAuthFixtures.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';
import { ATTESTATION, linkCall, profileConsentFixture } from '@src/shared/test/profileConsentFixture.js';

const accept = { decision: 'accepted' };
const decline = { decision: 'declined' };

describe('SPEC-040/SPEC-088: 1-Link gộp vào nhà + liên kết hồ sơ & cookie lời mời Google', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
  });
  afterAll(async () => t?.stop());

  const inviteWithRole = async (
    f: Awaited<ReturnType<typeof profileConsentFixture>>,
    profileId: string,
    role: 'member' | 'main',
  ) => {
    const res = await t.call(f.main, 'POST', `/api/health-profiles/${profileId}/link-invitations`, { role });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { url: string; expiresAt: string; role: 'member' | 'main' };
    expect(body.role).toBe(role);
    return { ...body, token: new URL(body.url).hash.replace('#token=', '') };
  };

  it('tài khoản chưa vào nhà xem và đồng ý 1-Link: vào nhà theo role, gắn hồ sơ, ghi audit và xóa người nhận hộ', async () => {
    const f = await profileConsentFixture(t);
    const profile = await f.create({ displayName: 'Bố Hùng', birthYear: 1955, consent: ATTESTATION });
    await t.owner.query(
      'INSERT INTO reminder_recipients(health_profile_id,family_id,account_id) VALUES($1,$2,$3)',
      [profile.id, f.familyId, f.main.accountId],
    );
    const link = await inviteWithRole(f, profile.id, 'main');
    const newcomer = await seedSession(t.owner, await seedAccount(t.owner, { displayName: 'Bố Hùng' }));
    const viewRes = await linkCall(t, newcomer, link.token);
    expect(viewRes.status).toBe(200);
    expect(await viewRes.json()).toMatchObject({
      profileName: 'Bố Hùng',
      canAccept: true,
      role: 'main',
      willJoinFamily: true,
    });
    const acceptRes = await linkCall(t, newcomer, link.token, accept);
    expect(acceptRes.status).toBe(200);
    expect(await acceptRes.json()).toEqual({
      outcome: 'linked',
      profileId: profile.id,
      profileName: 'Bố Hùng',
      consentStatus: 'confirmed',
    });
    const acc = (
      await t.owner.query('SELECT family_id, family_role, health_profile_id FROM accounts WHERE id=$1', [
        newcomer.accountId,
      ])
    ).rows[0];
    expect(acc).toEqual({
      family_id: f.familyId,
      family_role: 'main',
      health_profile_id: profile.id,
    });
    const recipients = (
      await t.owner.query('SELECT account_id FROM reminder_recipients WHERE health_profile_id=$1', [
        profile.id,
      ])
    ).rows;
    expect(recipients).toEqual([]);
    const audit = (
      await t.owner.query(
        "SELECT action, target_account_id FROM admin_audit_events WHERE action='invitation_accepted' AND target_account_id=$1",
        [newcomer.accountId],
      )
    ).rows;
    expect(audit).toHaveLength(1);
  });

  it('tài khoản chưa vào nhà từ chối 1-Link: không gia nhập nhà', async () => {
    const f = await profileConsentFixture(t);
    const profile = await f.create({ displayName: 'Cô Hoa', birthYear: 1962 });
    const link = await inviteWithRole(f, profile.id, 'member');
    const newcomer = await seedSession(t.owner, await seedAccount(t.owner, { displayName: 'Cô Hoa' }));
    const res = await linkCall(t, newcomer, link.token, decline);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ outcome: 'declined', consentStatus: 'declined' });
    const acc = (
      await t.owner.query('SELECT family_id, health_profile_id FROM accounts WHERE id=$1', [
        newcomer.accountId,
      ])
    ).rows[0];
    expect(acc).toEqual({ family_id: null, health_profile_id: null });
  });

  it('nhà đang chờ xóa (deletion_pending) chặn tạo 1-Link và chặn người chưa vào nhà chấp nhận bằng 409', async () => {
    const f = await profileConsentFixture(t);
    const profile = await f.create({ displayName: 'Ông Nội', birthYear: 1945, consent: ATTESTATION });
    const link = await inviteWithRole(f, profile.id, 'member');
    await t.owner.query(
      `INSERT INTO family_deletion_requests(id, family_id, requested_by, status, execute_at)
       VALUES ($1, $2, $3, 'pending', now() + interval '7 days')`,
      [randomUUID(), f.familyId, f.main.accountId],
    );
    const createBlocked = await t.call(
      f.main,
      'POST',
      `/api/health-profiles/${profile.id}/link-invitations`,
      {
        role: 'member',
      },
    );
    expect(createBlocked.status).toBe(409);
    expect(await createBlocked.json()).toMatchObject({ error: { code: 'ERR_DELETION_PENDING' } });
    const newcomer = await seedSession(t.owner, await seedAccount(t.owner, { displayName: 'Ông Nội' }));
    const viewBlocked = await linkCall(t, newcomer, link.token);
    expect(viewBlocked.status).toBe(409);
    const acceptBlocked = await linkCall(t, newcomer, link.token, accept);
    expect(acceptBlocked.status).toBe(409);
  });
});
