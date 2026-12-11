import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  doseWeekSchema,
  type HealthProfile,
  type MedicationCourse,
  type SelfReminder,
} from '@angia/contracts';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { vietnamDate } from '@src/shared/test/createFiniteCourse.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { seedPendingDocument } from '@src/shared/test/seedPendingDocument.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const today = vietnamDate(0);
const noonVietnam = new Date(`${today}T05:00:00.000Z`);

function rxItem(
  name: string,
  quantityPerDose: number,
  slots: ('morning' | 'noon' | 'afternoon' | 'evening')[],
  extra: object = {},
) {
  return {
    name,
    strength: null,
    quantityPerDose,
    externalUse: false,
    doseUnit: 'viên',
    slots,
    durationDays: 10,
    longTerm: false,
    note: null,
    totalQuantity: null,
    ...extra,
  };
}

async function seedMorningReminder(
  t: ProfileTestApp,
  familyId: string,
  profileId: string,
  courseId: string,
  name: string,
  quantityPerDose: string,
) {
  const id = randomUUID();
  const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
  const sealed = crypto.sealJson(
    {
      familyId: familyId.toLowerCase(),
      ownerId: profileId.toLowerCase(),
      table: 'reminders',
      rowId: id.toLowerCase(),
      column: 'medications',
    },
    [{ courseId, name, strength: null, quantityPerDose, doseUnit: 'viên' }],
  );
  await t.owner.query(
    `INSERT INTO reminders(id,family_id,health_profile_id,date,slot,scheduled_at,medications)
     VALUES ($1,$2,$3,$4,'morning',$5,$6)`,
    [id, familyId, profileId, today, `${today}T00:30:00.000Z`, sealed],
  );
  return id;
}

describe('Đồng bộ lời nhắc tức thì trong ngày (SPEC-027, SPEC-089, BR-037)', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp('http://localhost:5173', { now: () => noonVietnam });
  });
  afterAll(async () => t?.stop());

  async function setupProfileWithSlots() {
    const familyId = await t.family();
    const main = await t.session(familyId, 'main', 'Con gái');
    const profile = (await (
      await t.call(main, 'POST', '/api/health-profiles', { displayName: 'Mẹ Lan', birthYear: 1962 })
    ).json()) as HealthProfile;
    await confirmConsentByAttestation(t, main, profile.id);
    expect(
      (
        await t.call(main, 'PUT', `/api/health-profiles/${profile.id}/dose-slots`, {
          slots: { morning: '07:30', afternoon: '17:00', evening: '20:00' },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await t.call(main, 'PUT', `/api/health-profiles/${profile.id}/reminder-recipients`, {
          recipientAccountIds: [main.accountId],
        })
      ).status,
    ).toBe(200);
    return { familyId, main, profile };
  }

  it('lưu đơn lúc 12:00 VN: không tạo 07:30 quá giờ; tạo ngay 17:00 và 20:00, giải mã AEAD qua API', async () => {
    const { familyId, main, profile } = await setupProfileWithSlots();
    const save = await t.call(main, 'POST', `/api/health-profiles/${profile.id}/manual-records`, {
      type: 'prescription',
      data: {
        type: 'prescription',
        issuedDate: today,
        revisitDate: null,
        facility: 'BV Chợ Rẫy',
        diagnosis: null,
        items: [rxItem('Amlodipin', 1, ['morning', 'afternoon', 'evening'])],
      },
    });
    expect(save.status).toBe(200);
    const dbRows = await t.owner.query<{ slot: string; medications: string }>(
      `SELECT slot, medications FROM reminders WHERE family_id=$1 AND health_profile_id=$2 AND date=$3 ORDER BY scheduled_at`,
      [familyId, profile.id, today],
    );
    expect(dbRows.rows.map((r) => r.slot)).toEqual(['afternoon', 'evening']);
    expect(dbRows.rows.every((r) => r.medications.startsWith('enc1.1.'))).toBe(true);

    const dayResp = await t.call(main, 'GET', `/api/health-profiles/${profile.id}/reminders?date=${today}`);
    expect(dayResp.status).toBe(200);
    const dayReminders = (await dayResp.json()) as SelfReminder[];
    expect(dayReminders.map((r) => r.slot)).toEqual(['afternoon', 'evening']);
    expect(dayReminders[0]?.medications).toEqual([
      { name: 'Amlodipin', strength: null, quantityPerDose: '1', doseUnit: 'viên' },
    ]);

    const weekResp = await t.call(main, 'GET', '/api/family/dose-week');
    expect(weekResp.status).toBe(200);
    const week = doseWeekSchema.parse(await weekResp.json());
    const todayEntry = week.days
      .find((d) => d.date === today)
      ?.profiles.find((p) => p.profileId === profile.id);
    expect(todayEntry?.slots.map((s) => s.slot)).toEqual(['afternoon', 'evening']);
    expect(todayEntry?.slots[1]?.medications[0]?.name).toBe('Amlodipin');
  });

  it('duyệt đơn mới thay A→B + thêm C, đổi giờ và dừng thuốc: giữ nguyên 07:30 đã xác nhận, cập nhật 17:00/20:00 và xoá buổi trống', async () => {
    const { familyId, main, profile } = await setupProfileWithSlots();
    const initial = await t.call(main, 'POST', `/api/health-profiles/${profile.id}/manual-records`, {
      type: 'prescription',
      data: {
        type: 'prescription',
        issuedDate: today,
        revisitDate: null,
        facility: null,
        diagnosis: null,
        items: [rxItem('Amlodipin', 1, ['morning', 'afternoon', 'evening'])],
      },
    });
    expect(initial.status).toBe(200);
    const activeBefore = (await (
      await t.call(main, 'GET', `/api/health-profiles/${profile.id}/medication-courses/stoppable`)
    ).json()) as { courses: MedicationCourse[] };
    const courseA = activeBefore.courses[0]!;

    const morningId = await seedMorningReminder(t, familyId, profile.id, courseA.id, 'Amlodipin', '1');
    expect((await t.call(main, 'POST', `/api/reminders/${morningId}/dose-confirmation`, {})).status).toBe(
      200,
    );
    const sentAt = `${today}T04:55:00.000Z`;
    await t.owner.query(
      `UPDATE reminders SET sent_at=$1 WHERE family_id=$2 AND health_profile_id=$3 AND date=$4 AND slot='afternoon'`,
      [sentAt, familyId, profile.id, today],
    );

    const pending = await seedPendingDocument(
      t,
      { familyId, profileId: profile.id, accountId: main.accountId },
      { type: 'prescription', issuedDate: today, items: [] },
    );
    const approve = await t.call(main, 'POST', `/api/source-documents/${pending.documentId}/approve`, {
      type: 'prescription',
      confirmDuplicate: true,
      data: {
        type: 'prescription',
        issuedDate: today,
        revisitDate: null,
        facility: 'BV mới',
        diagnosis: null,
        items: [
          rxItem('Amlodipin', 2, ['morning', 'afternoon', 'evening'], {
            resolution: 'replace',
            expectedConflictCourseIds: [courseA.id],
          }),
          rxItem('Metformin', 1, ['afternoon', 'evening']),
        ],
      },
    });
    expect(approve.status).toBe(200);

    const afterApprove = (await (
      await t.call(main, 'GET', `/api/health-profiles/${profile.id}/reminders?date=${today}`)
    ).json()) as SelfReminder[];
    expect(afterApprove.map((r) => r.slot)).toEqual(['morning', 'afternoon', 'evening']);
    expect(afterApprove[0]?.medications).toEqual([
      { name: 'Amlodipin', strength: null, quantityPerDose: '1', doseUnit: 'viên' },
    ]);
    expect(afterApprove[1]?.medications.map((m) => `${m.name} x${m.quantityPerDose}`)).toEqual([
      'Amlodipin x2',
      'Metformin x1',
    ]);
    expect(afterApprove[2]?.medications.map((m) => `${m.name} x${m.quantityPerDose}`)).toEqual([
      'Amlodipin x2',
      'Metformin x1',
    ]);

    expect(
      (
        await t.call(main, 'PUT', `/api/health-profiles/${profile.id}/dose-slots`, {
          slots: { morning: '07:30', afternoon: '16:30', evening: '21:00' },
        })
      ).status,
    ).toBe(200);
    const times = await t.owner.query<{ slot: string; scheduled_at: Date; sent_at: Date | null }>(
      `SELECT slot, scheduled_at, sent_at FROM reminders WHERE family_id=$1 AND health_profile_id=$2 AND date=$3 ORDER BY slot`,
      [familyId, profile.id, today],
    );
    const bySlot = new Map(times.rows.map((r) => [r.slot, r]));
    expect(bySlot.get('afternoon')?.scheduled_at.toISOString()).toBe(`${today}T10:00:00.000Z`);
    expect(bySlot.get('afternoon')?.sent_at?.toISOString()).toBe(sentAt);
    expect(bySlot.get('evening')?.scheduled_at.toISOString()).toBe(`${today}T14:00:00.000Z`);
    expect(bySlot.get('evening')?.sent_at).toBeNull();

    const activeNow = (await (
      await t.call(main, 'GET', `/api/health-profiles/${profile.id}/medication-courses/stoppable`)
    ).json()) as { courses: MedicationCourse[] };
    for (const course of activeNow.courses) {
      expect(
        (
          await t.call(
            main,
            'POST',
            `/api/health-profiles/${profile.id}/medication-courses/${course.id}/stop`,
            {
              stopDate: today,
            },
          )
        ).status,
      ).toBe(200);
    }
    const afterStop = (await (
      await t.call(main, 'GET', `/api/health-profiles/${profile.id}/reminders?date=${today}`)
    ).json()) as SelfReminder[];
    expect(afterStop.map((r) => r.slot)).toEqual(['morning']);
  });
});
