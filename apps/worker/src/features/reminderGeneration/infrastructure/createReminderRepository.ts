import type { FamilyEnvelopeCrypto, HealthMasterKeyRing } from '@angia/crypto';
import {
  openWorkerNullableNumericText,
  openWorkerNullableText,
  openWorkerText,
} from '@src/shared/crypto/workerClinicalCrypto.js';
import { loadWorkerFamilyCrypto } from '@src/shared/crypto/loadWorkerFamilyCrypto.js';
import { listEffectiveReminderAssignments } from '@src/shared/db/listEffectiveReminderAssignments.js';
import type pg from 'pg';
import { generateRevisitReminders } from './generateRevisitReminders.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { ReminderFamilyStore, ReminderRepository } from '../application/ports.js';
import type { CourseSnapshot, DailyReminder, DailySlot, ProfileSnapshot } from '../domain/DailyReminder.js';

type CourseRow = Omit<CourseSnapshot, 'quantityPerDose'> & {
  profileId: string;
  quantityPerDose: string | null;
};

function groupBy<T extends { profileId: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(row.profileId);
    if (group) group.push(row);
    else groups.set(row.profileId, [row]);
  }
  return groups;
}

function openCourseRows(crypto: FamilyEnvelopeCrypto, familyId: string, rows: CourseRow[]) {
  return rows.map(({ profileId, ...course }) => ({
    profileId,
    ...course,
    name: openWorkerText(crypto, familyId, profileId, 'medication_courses', course.id, 'name', course.name),
    strength: openWorkerNullableText(
      crypto,
      familyId,
      profileId,
      'medication_courses',
      course.id,
      'strength',
      course.strength,
    ),
    quantityPerDose: openWorkerNullableNumericText(
      crypto,
      familyId,
      profileId,
      'medication_courses',
      course.id,
      'quantity_per_dose',
      course.quantityPerDose,
    ),
    doseUnit: openWorkerNullableText(
      crypto,
      familyId,
      profileId,
      'medication_courses',
      course.id,
      'dose_unit',
      course.doseUnit,
    ),
  }));
}

async function listProfiles(
  client: pg.PoolClient,
  familyId: string,
  date: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<ProfileSnapshot[]> {
  const profiles = await client.query<{ id: string; consentConfirmed: boolean }>(
    `SELECT id, consent_status = 'confirmed' AS "consentConfirmed" FROM health_profiles WHERE family_id = $1 ORDER BY id`,
    [familyId],
  );
  const slots = await client.query<{ profileId: string; slot: DailySlot; time: string }>(
    `SELECT health_profile_id AS "profileId", slot, to_char(time_of_day, 'HH24:MI') AS time
       FROM dose_slots WHERE family_id = $1`,
    [familyId],
  );
  const recipients = await listEffectiveReminderAssignments(client, familyId, crypto);
  // Ép kiểu text: pg trả date thành Date theo múi giờ tiến trình, dễ lệch ngày.
  const courses = await client.query<CourseRow>(
    `SELECT id, health_profile_id AS "profileId", name, strength, quantity_per_dose AS "quantityPerDose",
            dose_unit AS "doseUnit", slots, start_date::text AS "startDate", end_date::text AS "endDate"
       FROM medication_courses
      WHERE family_id = $1 AND start_date <= $2 AND (end_date IS NULL OR end_date >= $2)
      ORDER BY id`,
    [familyId, date],
  );
  const [slotsOf, recipientsOf, coursesOf] = [
    groupBy(slots.rows),
    groupBy(recipients),
    groupBy(openCourseRows(crypto, familyId, courses.rows)),
  ];
  return profiles.rows.map((profile) => ({
    profileId: profile.id,
    consentConfirmed: profile.consentConfirmed,
    slotTimes: Object.fromEntries((slotsOf.get(profile.id) ?? []).map((s) => [s.slot, s.time])),
    courses: (coursesOf.get(profile.id) ?? []).map(({ profileId: _, ...course }) => course),
    assignedAccountIds: (recipientsOf.get(profile.id) ?? []).map((r) => r.accountId),
  }));
}

async function insertReminders(
  client: pg.PoolClient,
  familyId: string,
  reminders: DailyReminder[],
  newId: () => string,
  crypto: FamilyEnvelopeCrypto,
): Promise<number> {
  if (reminders.length === 0) return 0;
  const values: unknown[] = [];
  const tuples = reminders.map((reminder, index) => {
    const id = newId();
    const { profileId, date, slot, scheduledAt, medications } = reminder;
    const sealed = crypto.sealJson(
      { familyId, ownerId: profileId, table: 'reminders', rowId: id, column: 'medications' },
      medications,
    );
    values.push(id, familyId, profileId, date, slot, scheduledAt, sealed);
    const at = index * 7;
    return `($${at + 1}, $${at + 2}, $${at + 3}, $${at + 4}, $${at + 5}, $${at + 6}, $${at + 7})`;
  });
  const result = await client.query(
    `INSERT INTO reminders (id, family_id, health_profile_id, date, slot, scheduled_at, medications)
     VALUES ${tuples.join(', ')}
     ON CONFLICT ON CONSTRAINT reminders_profile_date_slot_unique DO NOTHING`,
    values,
  );
  return result.rowCount ?? 0;
}

// Pool role app NOBYPASSRLS: families/accounts không áp RLS nên liệt kê được (lọc family_id tường minh);
// dữ liệu sức khỏe chỉ đọc/ghi trong withFamilyScope (Tech Spec §3).
export function createReminderRepository(
  pool: pg.Pool,
  newId: () => string,
  masterKeys: HealthMasterKeyRing,
): ReminderRepository {
  return {
    listFamilyIds: async () =>
      (await pool.query<{ id: string }>('SELECT id FROM families ORDER BY id')).rows.map((row) => row.id),
    withFamily: (familyId, work) =>
      withFamilyScope(pool, familyId, (client) => {
        const getCrypto = () => loadWorkerFamilyCrypto(client, masterKeys, familyId);
        const store: ReminderFamilyStore = {
          generateRevisitReminders: (date) => generateRevisitReminders(client, familyId, date, newId),
          listFamilyAccounts: async () =>
            (
              await client.query(
                `SELECT id, family_role AS role, health_profile_id AS "healthProfileId"
                   FROM accounts WHERE family_id = $1 AND family_role IS NOT NULL`,
                [familyId],
              )
            ).rows,
          listProfiles: async (date) => listProfiles(client, familyId, date, await getCrypto()),
          insertReminders: async (reminders) =>
            insertReminders(client, familyId, reminders, newId, await getCrypto()),
        };
        return work(store);
      }),
  };
}
