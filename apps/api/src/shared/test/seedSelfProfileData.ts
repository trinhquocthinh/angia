import { seedPainJournal } from './seedPainJournal.js';
import { randomUUID } from 'node:crypto';
import type { HealthProfile } from '@angia/contracts';
import type { RouteOfKind } from './healthDataRoutes.js';
import { TEST_HEALTH_MASTER_KEYS } from './createProfileTestDataExportDependencies.js';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';
import { confirmConsentByAttestation } from './confirmConsentByAttestation.js';
import { manualCourse } from './healthDataFixtures.js';
import { asNeededItem, seedAsNeededDose } from './seedAsNeededDose.js';
import { seedTemperatureReading } from './seedTemperatureReading.js';
import { vietnamDate } from './createFiniteCourse.js';
import type { SeededSession } from './seedAuthFixtures.js';
import type { ProfileTestApp } from './startProfileTestApp.js';

const SELF_REMINDER_DATE = '2026-10-23';
const SELF_SERIES_QUERY = 'kind=blood_pressure&from=2026-10-01&to=2026-10-31';
export const SELF_EXTRA_QUERY = `from=${vietnamDate(-1)}&to=${vietnamDate()}`;
export const SELF_BASE_PATH = '/api/me/profile';
export const SELF_ROUTE_PATHS: Record<RouteOfKind<'self'>, string> = {
  'GET /api/me/profile/pain-issues': `${SELF_BASE_PATH}/pain-issues`,
  'GET /api/me/profile/pain-issues/:issueId': `${SELF_BASE_PATH}/pain-issues/:issueId`,
  'GET /api/me/profile/pain-issues/:issueId/context': `${SELF_BASE_PATH}/pain-issues/:issueId/context`,
  'GET /api/me/profile/pain-issues/:issueId/deletion-impact': `${SELF_BASE_PATH}/pain-issues/:issueId/deletion-impact`,
  'GET /api/me/profile': SELF_BASE_PATH,
  'GET /api/me/profile/dose-slots': `${SELF_BASE_PATH}/dose-slots`,
  'GET /api/me/profile/medications/current': `${SELF_BASE_PATH}/medications/current`,
  'GET /api/me/profile/prescriptions/:prescriptionId': `${SELF_BASE_PATH}/prescriptions/:prescriptionId`,
  'GET /api/me/profile/reminders': `${SELF_BASE_PATH}/reminders?date=${SELF_REMINDER_DATE}`,
  'GET /api/me/profile/dose-week': `${SELF_BASE_PATH}/dose-week?from=2026-10-19`,
  'GET /api/me/profile/revisits': `${SELF_BASE_PATH}/revisits`,
  'GET /api/me/profile/timeline': `${SELF_BASE_PATH}/timeline`,
  'GET /api/me/profile/measurements/series': `${SELF_BASE_PATH}/measurements/series?${SELF_SERIES_QUERY}`,
  'GET /api/me/profile/lab-result-series': `${SELF_BASE_PATH}/lab-result-series`,
  'GET /api/me/profile/temperatures': `${SELF_BASE_PATH}/temperatures?${SELF_EXTRA_QUERY}`,
  'GET /api/me/profile/as-needed-doses': `${SELF_BASE_PATH}/as-needed-doses?${SELF_EXTRA_QUERY}`,
};

async function createConfirmedProfile(
  t: ProfileTestApp,
  main: SeededSession,
  displayName: string,
  birthYear = 1950,
) {
  const created = await t.call(main, 'POST', '/api/health-profiles', { birthYear, displayName });
  const profile = (await created.json()) as HealthProfile;
  await confirmConsentByAttestation(t, main, profile.id);
  return profile;
}

async function seedDirectVitals(
  t: ProfileTestApp,
  crypto: Awaited<ReturnType<typeof loadTestFamilyCrypto>>,
  familyId: string,
  profileId: string,
  measurementId: string,
  labName: string,
) {
  const seal = (table: string, rowId: string, column: string, val: string) =>
    crypto.sealColumn({ familyId, ownerId: profileId, table, rowId, column }, val);
  await t.owner.query(
    `INSERT INTO measurements(id,family_id,health_profile_id,kind,measured_on,systolic,diastolic,manual_without_source)
     VALUES ($1,$2,$3,'blood_pressure','2026-10-02',$4,$5,true)`,
    [
      measurementId,
      familyId,
      profileId,
      seal('measurements', measurementId, 'systolic', '120'),
      seal('measurements', measurementId, 'diastolic', '80'),
    ],
  );
  const labId = randomUUID();
  await t.owner.query(
    `INSERT INTO lab_results(id,family_id,health_profile_id,result_date,test_name,test_name_normalized,value,unit,manual_without_source)
     VALUES ($1,$2,$3,'2026-10-03',$4,$5,$6,$7,true)`,
    [
      labId,
      familyId,
      profileId,
      seal('lab_results', labId, 'test_name', labName),
      crypto.blindIndex('lab_results', 'test_name_normalized', labName),
      seal('lab_results', labId, 'value', '5'),
      seal('lab_results', labId, 'unit', 'mmol/L'),
    ],
  );
}

async function seedDirectSelfRows(
  t: ProfileTestApp,
  familyId: string,
  profileId: string,
  name: string,
  ids: { prescriptionId: string; measurementId: string; reminderId: string; facility: string; lab: string },
) {
  const crypto = await loadTestFamilyCrypto(t.owner, familyId, TEST_HEALTH_MASTER_KEYS);
  const sealedMedications = crypto.sealJson(
    { familyId, ownerId: profileId, table: 'reminders', rowId: ids.reminderId, column: 'medications' },
    [{ courseId: randomUUID(), name: `Nhắc-${name}`, doseUnit: 'viên' }],
  );
  await t.owner.query(
    `INSERT INTO reminders(id,family_id,health_profile_id,date,slot,scheduled_at,medications)
     VALUES ($1,$2,$3,$4,'morning','2026-10-23T00:00:00.000Z',$5)`,
    [ids.reminderId, familyId, profileId, SELF_REMINDER_DATE, sealedMedications],
  );
  await t.owner.query(
    `INSERT INTO prescriptions(id,family_id,health_profile_id,issued_date,facility,diagnosis,revisit_date,manual_without_source)
     VALUES ($1,$2,$3,'2026-10-01',$4,$5,'2036-01-01',true)`,
    [
      ids.prescriptionId,
      familyId,
      profileId,
      crypto.sealColumn(
        {
          familyId,
          ownerId: profileId,
          table: 'prescriptions',
          rowId: ids.prescriptionId,
          column: 'facility',
        },
        ids.facility,
      ),
      crypto.sealColumn(
        {
          familyId,
          ownerId: profileId,
          table: 'prescriptions',
          rowId: ids.prescriptionId,
          column: 'diagnosis',
        },
        `Chẩn đoán-${name}`,
      ),
    ],
  );
  await seedDirectVitals(t, crypto, familyId, profileId, ids.measurementId, ids.lab);
}

// Một hồ sơ có dữ liệu ở mọi route tự xem; mỗi nguồn mang dấu riêng để so nội dung phản hồi.
export async function seedSelfProfileData(
  t: ProfileTestApp,
  main: SeededSession,
  familyId: string,
  name: string,
  birthYear?: number,
) {
  const profile = await createConfirmedProfile(t, main, name, birthYear);
  const { doseId } = await seedAsNeededDose(t, main, profile.id, {
    ...asNeededItem,
    name: `Khi cần-${name}`,
  });
  const temperatureId = await seedTemperatureReading(t, main, profile.id);
  const [prescriptionId, measurementId, reminderId] = [randomUUID(), randomUUID(), randomUUID()];
  const marker = {
    pain: (await seedPainJournal(t, main, profile.id)).painIssueId,
    prescription: prescriptionId,
    course: `Thuốc-${name}`,
    reminder: reminderId,
    facility: `Phòng khám-${name}`,
    measurement: measurementId,
    lab: `Chỉ số-${name}`,
    dose: doseId,
    temperature: temperatureId,
  };
  await t.call(main, 'POST', `/api/health-profiles/${profile.id}/medication-courses`, {
    ...manualCourse,
    name: marker.course,
    startDate: '2026-01-01',
  });
  await seedDirectSelfRows(t, familyId, profile.id, name, {
    prescriptionId,
    measurementId,
    reminderId,
    facility: marker.facility,
    lab: marker.lab,
  });
  return { profile, marker, foreign: Object.values(marker) };
}

export async function linkAccount(t: ProfileTestApp, accountId: string, profileId: string) {
  // Liên kết hồ sơ trẻ phải bỏ tư cách giám hộ trong cùng câu lệnh (SPEC-070).
  await t.owner.query(
    `WITH cleared AS (DELETE FROM profile_guardians WHERE health_profile_id = $1)
     UPDATE accounts SET health_profile_id = $1 WHERE id = $2`,
    [profileId, accountId],
  );
}
