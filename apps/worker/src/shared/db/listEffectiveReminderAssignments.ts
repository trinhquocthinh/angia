import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type pg from 'pg';
import { openWorkerNullableText } from '@src/shared/crypto/workerClinicalCrypto.js';

function vnCurrentYear(): number {
  return Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(new Date()),
  );
}

// Caller giữ withFamilyScope. Tuổi theo năm Việt Nam; giám hộ là nguồn duy nhất cho trẻ chưa liên kết.
export async function listEffectiveReminderAssignments(
  client: pg.PoolClient,
  familyId: string,
  crypto: FamilyEnvelopeCrypto,
  profileId: string | null = null,
) {
  const profiles = await client.query<{ id: string; birthYear: string | null; linked: boolean }>(
    `SELECT id, birth_year AS "birthYear",
            EXISTS (SELECT 1 FROM accounts a WHERE a.health_profile_id = health_profiles.id) AS linked
       FROM health_profiles WHERE family_id = $1 AND ($2::uuid IS NULL OR id = $2)`,
    [familyId, profileId],
  );
  const year = vnCurrentYear();
  const guardedIds: string[] = [];
  const unguardedIds: string[] = [];
  for (const profile of profiles.rows) {
    const rawBirthYear = openWorkerNullableText(
      crypto,
      familyId,
      profile.id,
      'health_profiles',
      profile.id,
      'birth_year',
      profile.birthYear,
    );
    const parsedYear = rawBirthYear && /^[0-9]{4}$/.test(rawBirthYear) ? Number(rawBirthYear) : null;
    if (!profile.linked && parsedYear !== null && year - parsedYear < 18) guardedIds.push(profile.id);
    else unguardedIds.push(profile.id);
  }
  const { rows } = await client.query<{ profileId: string; accountId: string }>(
    `SELECT g.health_profile_id AS "profileId", g.account_id AS "accountId"
       FROM profile_guardians g WHERE g.family_id = $1 AND g.health_profile_id = ANY($2::uuid[])
     UNION ALL
     SELECT r.health_profile_id AS "profileId", r.account_id AS "accountId"
       FROM reminder_recipients r WHERE r.family_id = $1 AND r.health_profile_id = ANY($3::uuid[])`,
    [familyId, guardedIds, unguardedIds],
  );
  return rows;
}
