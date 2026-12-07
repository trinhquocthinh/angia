import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { doseWeekSchema, type DoseWeek } from '@angia/contracts';
import {
  createDoseConfirmationFixture,
  createNamedProfile,
} from '@src/shared/test/createDoseConfirmationFixture.js';
import { vietnamDate } from '@src/shared/test/createFiniteCourse.js';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const shift = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const today = vietnamDate();
const monday = shift(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
const familyPath = '/api/family/dose-week';
const selfPath = '/api/me/profile/dose-week';

describe('API liều trong tuần và RLS (SPEC-089, BR-092)', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
  });
  afterAll(async () => t?.stop());
  const fixture = () => createDoseConfirmationFixture(t);

  it('from Thứ 3 hoặc sai ngày trả 422; member gọi route main bị chặn; phiên là bắt buộc', async () => {
    const f = await fixture();
    for (const path of [familyPath, selfPath]) {
      const user = path === familyPath ? f.father : f.linked;
      for (const from of [shift(monday, 1), 'abc', '2026-02-30']) {
        const response = await t.call(user, 'GET', `${path}?from=${from}`);
        expect(response.status).toBe(422);
        expect(await response.json()).toMatchObject({ error: { code: 'ERR_VALIDATION' } });
      }
      expect((await t.app.request(path)).status).toBe(401);
    }
    expect((await t.call(f.linked, 'GET', familyPath)).status).toBe(403);
  });
  it('Bà ngoại chỉ có liều vài ngày; ngày khác không chứa Bà; ngày trống profiles rỗng; giữ snapshot', async () => {
    const f = await fixture();
    const from = shift(monday, -7);
    for (const offset of [0, 2, 4]) await f.reminderOn(f.motherProfile.id, shift(from, offset));
    await f.reminderOn(f.childProfile.id, from);
    const pending = await createNamedProfile(t, f.father, 'Chưa đồng thuận');
    await f.reminderOn(pending.id, from);
    const response = await t.call(f.father, 'GET', `${familyPath}?from=${from}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const week = doseWeekSchema.parse(await response.json());
    expect(week.days.map((d) => d.profiles.map((p) => p.profileId))).toEqual([
      [f.motherProfile.id, f.childProfile.id],
      [],
      [f.motherProfile.id],
      [],
      [f.motherProfile.id],
      [],
      [],
    ]);
    expect(week.days[0]?.profiles[0]).toMatchObject({
      displayName: 'Bà',
      birthYear: 1950,
      slots: [{ medications: [{ name: 'Canxi' }, { name: 'Vitamin D' }], canConfirm: false, canUndo: false }],
    });
    expect(JSON.stringify(week)).not.toContain('courseId');
  });
  it('xác nhận được ghép đúng ngày và buổi trong truy vấn cả tuần', async () => {
    const f = await fixture();
    const from = shift(monday, -7);
    const firstId = await f.reminderOn(f.motherProfile.id, from);
    const nextDate = shift(from, 2);
    await f.reminderOn(f.motherProfile.id, nextDate);
    const id = randomUUID();
    const crypto = await loadTestFamilyCrypto(t.owner, f.familyId, t.masterKeys);
    const name = crypto.sealColumn(
      {
        familyId: f.familyId,
        ownerId: f.motherProfile.id,
        table: 'dose_confirmations',
        rowId: id,
        column: 'confirmed_by_name',
      },
      'Cha',
    );
    await t.owner.query(
      `INSERT INTO dose_confirmations(id,family_id,health_profile_id,date,slot,reminder_id,confirmed_by_account_id,confirmed_by_name,confirmed_at)
      VALUES ($1,$2,$3,$4,'morning',$5,$6,$7,$8)`,
      [id, f.familyId, f.motherProfile.id, from, firstId, f.father.accountId, name, `${from}T01:00:00Z`],
    );
    const response = await t.call(f.father, 'GET', `${familyPath}?from=${from}`);
    expect(response.status).toBe(200);
    const week = doseWeekSchema.parse(await response.json());
    expect(week.days[0]?.profiles[0]?.slots[0]).toMatchObject({
      confirmation: { reminderId: firstId, date: from, confirmedBy: { displayName: 'Cha' } },
      canConfirm: false,
      canUndo: false,
    });
    expect(week.days[2]?.profiles[0]?.slots[0]?.confirmation).toBeNull();
  });
  it('ngày tới tính từ đợt bắt đầu Thứ 4, kết thúc Thứ 7; không ghi lời nhắc xuống DB', async () => {
    const f = await fixture();
    const from = shift(monday, 7);
    const id = randomUUID();
    const crypto = await loadTestFamilyCrypto(t.owner, f.familyId, t.masterKeys);
    const seal = (column: string, value: string) =>
      crypto.sealColumn(
        { familyId: f.familyId, ownerId: f.motherProfile.id, table: 'medication_courses', rowId: id, column },
        value,
      );
    await t.owner.query(
      `INSERT INTO medication_courses(id,family_id,health_profile_id,source,name,name_normalized,quantity_per_dose,dose_unit,slots,start_date,end_date,status)
      VALUES ($1,$2,$3,'self_reported',$4,$9,$5,$6,ARRAY['morning'],$7,$8,'active')`,
      [
        id,
        f.familyId,
        f.motherProfile.id,
        seal('name', 'Vitamin'),
        seal('quantity_per_dose', '1.00'),
        seal('dose_unit', 'viên'),
        shift(from, 2),
        shift(from, 5),
        crypto.blindIndex('medication_courses', 'name_normalized', 'Vitamin'),
      ],
    );
    expect(
      (
        await t.call(f.father, 'PUT', `/api/health-profiles/${f.motherProfile.id}/dose-slots`, {
          slots: { morning: '07:00' },
        })
      ).status,
    ).toBe(200);
    await f.reminderOn(f.motherProfile.id, shift(from, 2));
    const before = await t.owner.query('SELECT id FROM reminders WHERE family_id=$1 ORDER BY id', [
      f.familyId,
    ]);
    const response = await t.call(f.father, 'GET', `${familyPath}?from=${from}`);
    expect(response.status).toBe(200);
    const week = doseWeekSchema.parse(await response.json());
    expect(week.days.map((d) => d.profiles.length)).toEqual([0, 0, 1, 1, 1, 1, 0]);
    expect(week.days[2]?.profiles[0]?.slots).toEqual([
      {
        reminderId: null,
        slot: 'morning',
        scheduledAt: `${shift(from, 2)}T00:00:00.000Z`,
        medications: [{ name: 'Vitamin', strength: null, quantityPerDose: '1', doseUnit: 'viên' }],
        confirmation: null,
        canConfirm: false,
        canUndo: false,
      },
    ]);
    expect(
      (await t.owner.query('SELECT id FROM reminders WHERE family_id=$1 ORDER BY id', [f.familyId])).rows,
    ).toEqual(before.rows);
    const self = doseWeekSchema.parse(
      await (await t.call(f.linked, 'GET', `${selfPath}?from=${from}`)).json(),
    );
    expect(self).toEqual(week);
  });
  it('tự xem chỉ thấy mình; phản ánh xác nhận hôm nay; chưa confirmed trả 409, không liên kết trả 404', async () => {
    const f = await fixture();
    await t.call(f.father, 'POST', `/api/reminders/${f.motherReminder}/dose-confirmation`, {});
    const response = await t.call(f.linked, 'GET', selfPath);
    expect(response.status).toBe(200);
    const week = doseWeekSchema.parse(await response.json());
    expect(week.today).toBe(today);
    const profiles = week.days.flatMap((d) => d.profiles);
    expect(profiles.map((p) => p.profileId)).toEqual([f.motherProfile.id]);
    expect(profiles[0]?.slots[0]).toMatchObject({
      reminderId: f.motherReminder,
      confirmation: { confirmedBy: { accountId: f.father.accountId } },
      canConfirm: false,
      canUndo: false,
    });
    expect((await t.call(f.otherMember, 'GET', selfPath)).status).toBe(404);
    await t.call(f.linked, 'POST', '/api/me/consent/withdraw', {});
    const withdrawn = await t.call(f.linked, 'GET', selfPath);
    expect(withdrawn.status).toBe(409);
    expect(await withdrawn.json()).toMatchObject({ error: { code: 'ERR_CONSENT_REQUIRED' } });
  });
  it('cả hai route không lộ hồ sơ/lời nhắc chéo gia đình kể cả khi chèn profileId/familyId vào query', async () => {
    const f = await fixture();
    const foreignMain = await t.session(await t.family());
    const from = shift(monday, -7);
    await f.reminderOn(f.motherProfile.id, from);
    await expectCrossFamilyDenied(
      () =>
        t.call(
          foreignMain,
          'GET',
          `${familyPath}?from=${from}&familyId=${f.familyId}&profileId=${f.motherProfile.id}`,
        ),
      () => t.call(foreignMain, 'GET', `${familyPath}?from=${from}&profileId=${randomUUID()}`),
      200,
    );
    const familyWeek = doseWeekSchema.parse(
      await (await t.call(foreignMain, 'GET', `${familyPath}?from=${from}`)).json(),
    );
    expect(familyWeek.days.every((d) => d.profiles.length === 0)).toBe(true);
    const foreign = await fixture();
    await expectCrossFamilyDenied(
      () => t.call(foreign.linked, 'GET', `${selfPath}?from=${from}&profileId=${f.motherProfile.id}`),
      () => t.call(foreign.linked, 'GET', `${selfPath}?from=${from}&profileId=${randomUUID()}`),
      200,
    );
    const week = (await (await t.call(foreign.linked, 'GET', `${selfPath}?from=${from}`)).json()) as DoseWeek;
    expect(week.days.every((d) => d.profiles.length === 0)).toBe(true);
  });
});
