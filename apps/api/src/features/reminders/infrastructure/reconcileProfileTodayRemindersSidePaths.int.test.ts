import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HealthProfile, ProfileLinkCreated } from '@angia/contracts';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { vietnamDate } from '@src/shared/test/createFiniteCourse.js';
import { linkCall, linkToken } from '@src/shared/test/profileConsentFixture.js';
import { seedPendingDocument } from '@src/shared/test/seedPendingDocument.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const today = vietnamDate(0);
const noonVietnam = new Date(`${today}T05:00:00.000Z`);

const rxData = {
  type: 'prescription',
  issuedDate: today,
  revisitDate: null,
  facility: 'BV Chợ Rẫy',
  diagnosis: null,
  items: [
    {
      name: 'Amlodipin',
      strength: null,
      quantityPerDose: 1,
      externalUse: false,
      doseUnit: 'viên',
      slots: ['afternoon', 'evening'],
      durationDays: 10,
      longTerm: false,
      note: null,
      totalQuantity: null,
    },
  ],
};

describe('Đồng bộ lời nhắc tức thì cho các nhánh phụ (BR-047, SPEC-027, SPEC-037)', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp('http://localhost:5173', { now: () => noonVietnam });
  });
  afterAll(async () => t?.stop());

  async function countTodayReminders(familyId: string, profileId: string) {
    const res = await t.owner.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM reminders WHERE family_id=$1 AND health_profile_id=$2 AND date=$3`,
      [familyId, profileId, today],
    );
    return Number(res.rows[0]?.count ?? 0);
  }

  async function setupConfirmedProfile(birthYear: number, withRecipient: boolean) {
    const familyId = await t.family();
    const main = await t.session(familyId, 'main', 'Người chăm');
    const profile = (await (
      await t.call(main, 'POST', '/api/health-profiles', { displayName: 'Hồ sơ thử', birthYear })
    ).json()) as HealthProfile;
    await confirmConsentByAttestation(t, main, profile.id);
    expect(
      (
        await t.call(main, 'PUT', `/api/health-profiles/${profile.id}/dose-slots`, {
          slots: { afternoon: '17:00', evening: '20:00' },
        })
      ).status,
    ).toBe(200);
    if (withRecipient) {
      expect(
        (
          await t.call(main, 'PUT', `/api/health-profiles/${profile.id}/reminder-recipients`, {
            recipientAccountIds: [main.accountId],
          })
        ).status,
      ).toBe(200);
    }
    return { familyId, main, profile };
  }

  it('BR-047: từ chối link liên kết trên hồ sơ main_attested chuyển withdrawn và xoá ngay lời nhắc chưa xác nhận hôm nay', async () => {
    const { familyId, main, profile } = await setupConfirmedProfile(1962, true);
    expect(
      (
        await t.call(main, 'POST', `/api/health-profiles/${profile.id}/manual-records`, {
          type: 'prescription',
          data: rxData,
        })
      ).status,
    ).toBe(200);
    expect(await countTodayReminders(familyId, profile.id)).toBe(2);

    const member = await t.session(familyId, 'member', 'Mẹ');
    const inviteRes = await t.call(main, 'POST', `/api/health-profiles/${profile.id}/link-invitations`, {});
    expect(inviteRes.status).toBe(201);
    const token = linkToken((await inviteRes.json()) as ProfileLinkCreated);
    expect((await linkCall(t, member, token, { decision: 'declined' })).status).toBe(200);
    expect(await countTodayReminders(familyId, profile.id)).toBe(0);
  });

  it('SPEC-037/SPEC-027: xoá chứng từ đơn thuốc đã duyệt xoá ngay lời nhắc chưa xác nhận hôm nay', async () => {
    const { familyId, main, profile } = await setupConfirmedProfile(1962, true);
    const pending = await seedPendingDocument(
      t,
      { familyId, profileId: profile.id, accountId: main.accountId },
      { type: 'prescription', issuedDate: today, items: [] },
    );
    expect(
      (
        await t.call(main, 'POST', `/api/source-documents/${pending.documentId}/approve`, {
          type: 'prescription',
          data: rxData,
        })
      ).status,
    ).toBe(200);
    expect(await countTodayReminders(familyId, profile.id)).toBe(2);

    expect(
      (await t.call(main, 'DELETE', `/api/source-documents/${pending.documentId}`, { confirm: 'XÓA' }))
        .status,
    ).toBe(204);
    expect(await countTodayReminders(familyId, profile.id)).toBe(0);
  });

  it('cập nhật năm sinh vị thành niên lên ≥ 18 xoá giám hộ và dọn ngay lời nhắc chưa xác nhận hôm nay', async () => {
    const { familyId, main, profile } = await setupConfirmedProfile(2015, false);
    expect(
      (
        await t.call(main, 'POST', `/api/health-profiles/${profile.id}/manual-records`, {
          type: 'prescription',
          data: rxData,
        })
      ).status,
    ).toBe(200);
    expect(await countTodayReminders(familyId, profile.id)).toBe(2);

    expect(
      (await t.call(main, 'PATCH', `/api/health-profiles/${profile.id}`, { birthYear: 1990 })).status,
    ).toBe(200);
    expect(await countTodayReminders(familyId, profile.id)).toBe(0);
  });
});
