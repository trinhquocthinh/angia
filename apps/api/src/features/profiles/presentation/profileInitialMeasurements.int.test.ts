import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HealthProfile, ProfileListItem } from '@angia/contracts';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { sealNullableNumeric, sealNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { toMeasurement } from '../../measurements/infrastructure/measurementRows.js';

const base = '/api/health-profiles';
const consent = { kind: 'attestation', attestation: true, basis: 'self', respondentName: 'Mẹ' };
const initialMeasurement = {
  bloodPressure: { systolic: 120, diastolic: 80, pulse: 70 },
  bloodGlucose: { value: 6.2, unit: 'mmol/L' },
};
// Thời điểm thật giữ phiên đăng nhập hợp lệ; cố định gần nửa đêm bằng test application riêng.
const now = () => new Date();
const year = Number(
  new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(now()),
);

describe('Lần đo đầu tiên và lần đo gần nhất trên hồ sơ', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp(undefined, { now });
  });
  afterAll(async () => {
    await t?.stop();
  });
  const setup = async () => {
    const familyId = await t.family();
    return { familyId, main: await t.session(familyId) };
  };
  const count = async (familyId: string, table: string) =>
    (await t.owner.query(`SELECT count(*)::int n FROM ${table} WHERE family_id=$1`, [familyId])).rows[0].n;

  it('TC-966: dưới 60 tuổi không tạo hồ sơ hoặc số đo', async () => {
    const { main, familyId } = await setup();
    const response = await t.call(main, 'POST', base, {
      displayName: 'Mẹ',
      birthYear: year - 59,
      consent,
      initialMeasurement,
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_VALIDATION' } });
    expect(await count(familyId, 'health_profiles')).toBe(0);
    expect(await count(familyId, 'measurements')).toBe(0);
  });
  it.each([
    [{ bloodPressure: { systolic: 80, diastolic: 80 } }, 'ERR_BP_INVALID'],
    [{ bloodGlucose: { value: 6 } }, 'ERR_GLUCOSE_UNIT_REQUIRED'],
    [{ bloodPressure: { systolic: 300, diastolic: 80 } }, 'ERR_OUT_OF_RANGE_UNCONFIRMED'],
    [{ bloodGlucose: { value: 700, unit: 'mg/dL' } }, 'ERR_OUT_OF_RANGE_UNCONFIRMED'],
  ])('TC-967: số đo sai không để lại hồ sơ %j', async (initial, code) => {
    const { main, familyId } = await setup();
    const response = await t.call(main, 'POST', base, {
      displayName: 'Mẹ',
      birthYear: year - 60,
      consent,
      initialMeasurement: initial,
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code } });
    expect(await count(familyId, 'health_profiles')).toBe(0);
    expect(await count(familyId, 'measurements')).toBe(0);
  });
  it('TC-967: lưu hai loại số đo nhập tay đã mã hóa và ngày/giờ Việt Nam', async () => {
    const { main, familyId } = await setup();
    const before = new Date();
    const response = await t.call(main, 'POST', base, {
      displayName: 'Mẹ',
      birthYear: year - 60,
      consent,
      initialMeasurement,
    });
    expect(response.status).toBe(201);
    const profile = (await response.json()) as HealthProfile;
    const rows = (
      await t.owner.query(
        'SELECT *, measured_on::text AS measured_on_text FROM measurements WHERE health_profile_id=$1',
        [profile.id],
      )
    ).rows;
    expect(rows).toHaveLength(2);
    const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
    const mapRow = (r: (typeof rows)[number]) =>
      toMeasurement(crypto, familyId, {
        id: r.id,
        healthProfileId: r.health_profile_id,
        familyId,
        sourceDocumentId: r.source_document_id,
        kind: r.kind,
        measuredOn: r.measured_on_text,
        measuredTime: r.measured_time,
        systolic: r.systolic,
        diastolic: r.diastolic,
        pulse: r.pulse,
        glucoseValue: r.glucose_value,
        glucoseUnit: r.glucose_unit,
        manualWithoutSource: r.manual_without_source,
        createdAt: r.created_at,
      });
    const local = (date: Date) =>
      new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(date);
    for (const row of rows) {
      expect(row.manual_without_source).toBe(true);
      expect(row.source_document_id).toBeNull();
      expect(row.measured_time).toMatch(/^enc1\./);
      const decoded = mapRow(row);
      expect([local(before), local(new Date())]).toContain(`${decoded.measuredOn} ${decoded.measuredTime}`);
      expect(row.systolic ?? row.glucose_value).toMatch(/^enc1\./);
    }
    const list = (await (await t.call(main, 'GET', base)).json()) as ProfileListItem[];
    expect(list[0]).toMatchObject({
      latestBloodPressure: { systolic: 120, diastolic: 80, pulse: 70 },
      latestBloodGlucose: { value: 6.2, unit: 'mmol/L' },
    });
    expect((await t.call(main, 'GET', `/api/health-profiles/${profile.id}/measurements`)).status).toBe(200);
  });
  it('TC-967: tự xác nhận và xác nhận ngoài khoảng vẫn giữ đơn vị gốc', async () => {
    const { main, familyId } = await setup();
    const response = await t.call(main, 'POST', base, {
      displayName: 'Tôi',
      birthYear: year - 60,
      linkedAccountId: main.accountId,
      consent: { kind: 'self' },
      initialMeasurement: {
        bloodGlucose: { value: 700, unit: 'mg/dL' },
        confirmOutOfRange: true,
      },
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ consentSource: 'self', consentStatus: 'confirmed' });
    const list = (await (await t.call(main, 'GET', base)).json()) as ProfileListItem[];
    expect(list[0]).toMatchObject({
      latestBloodPressure: null,
      latestBloodGlucose: { value: 700, unit: 'mg/dL' },
    });
    expect(await count(familyId, 'measurements')).toBe(1);
  });
  it('TC-967: lỗi ghi measurements rollback cả hồ sơ', async () => {
    const { main, familyId } = await setup();
    await t.owner
      .query(`CREATE FUNCTION fail_initial_measurement() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Lỗi ghi thử nghiệm'; END $$;
      CREATE TRIGGER fail_initial_measurement BEFORE INSERT ON measurements FOR EACH ROW EXECUTE FUNCTION fail_initial_measurement()`);
    try {
      expect(
        (
          await t.call(main, 'POST', base, {
            displayName: 'Mẹ',
            birthYear: year - 60,
            consent,
            initialMeasurement,
          })
        ).status,
      ).toBe(500);
      expect(await count(familyId, 'health_profiles')).toBe(0);
      expect(await count(familyId, 'measurements')).toBe(0);
    } finally {
      await t.owner.query(
        'DROP TRIGGER fail_initial_measurement ON measurements; DROP FUNCTION fail_initial_measurement()',
      );
    }
  });
  it('TC-968: pending hoặc liên kết người khác không được gửi dữ liệu sức khỏe', async () => {
    const { main, familyId } = await setup();
    const other = await t.session(familyId, 'member');
    for (const extra of [{ heightCm: 165 }, { weightKg: 58 }, { initialMeasurement }]) {
      for (const linked of [{}, { linkedAccountId: other.accountId }]) {
        expect(
          (await t.call(main, 'POST', base, { displayName: 'Mẹ', birthYear: year - 60, ...linked, ...extra }))
            .status,
        ).toBe(422);
      }
    }
    expect(await count(familyId, 'health_profiles')).toBe(0);
  });
  it('TC-972: giải mã trước khi chọn giờ mới nhất và ẩn số đo khi dưới 60 hoặc chưa confirmed', async () => {
    const { main, familyId } = await setup();
    const profile = (await (
      await t.call(main, 'POST', base, {
        displayName: 'Mẹ',
        birthYear: year - 60,
        consent,
        initialMeasurement,
      })
    ).json()) as HealthProfile;
    const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
    const rows = (
      await t.owner.query(
        "SELECT id FROM measurements WHERE health_profile_id=$1 AND kind='blood_pressure'",
        [profile.id],
      )
    ).rows;
    const id = rows[0].id as string;
    // Cùng ngày: giờ có giá trị thắng NULL ngay cả khi bản NULL được tạo sau.
    await t.owner.query(
      `INSERT INTO measurements(id,family_id,health_profile_id,kind,measured_on,manual_without_source,systolic,diastolic)
      SELECT gen_random_uuid(),family_id,health_profile_id,kind,measured_on,true,NULL,NULL FROM measurements WHERE id=$1`,
      [id],
    );
    const latestId = (
      await t.owner.query(
        "SELECT id FROM measurements WHERE health_profile_id=$1 AND id<>$2 AND kind='blood_pressure'",
        [profile.id, id],
      )
    ).rows[0].id as string;
    await t.owner.query('UPDATE measurements SET systolic=$2,diastolic=$3 WHERE id=$1', [
      latestId,
      sealNullableNumeric(crypto, familyId, profile.id, 'measurements', latestId, 'systolic', 130),
      sealNullableNumeric(crypto, familyId, profile.id, 'measurements', latestId, 'diastolic', 85),
    ]);
    const read = async () => ((await (await t.call(main, 'GET', base)).json()) as ProfileListItem[])[0]!;
    expect((await read()).latestBloodPressure?.systolic).toBe(120);
    await t.owner.query('UPDATE measurements SET measured_time=$2 WHERE id=$1', [
      latestId,
      sealNullableText(crypto, familyId, profile.id, 'measurements', latestId, 'measured_time', '23:59'),
    ]);
    expect((await read()).latestBloodPressure?.systolic).toBe(130);
    expect((await read()).latestBloodGlucose?.value).toBe(6.2);
    expect((await t.call(main, 'PATCH', `${base}/${profile.id}`, { birthYear: year - 59 })).status).toBe(200);
    expect(await read()).toMatchObject({ latestBloodPressure: null, latestBloodGlucose: null });
    await t.owner.query("UPDATE health_profiles SET birth_year=NULL, consent_status='pending' WHERE id=$1", [
      profile.id,
    ]);
    expect(await read()).toMatchObject({ latestBloodPressure: null, latestBloodGlucose: null });
  });
});
