import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { healthProfiles, profileGuardians } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';

// Khoá hồ sơ trước khi đếm để hai lệnh hạ/gỡ không cùng bỏ người giám hộ cuối.
export async function releaseMemberGuardians(tx: FamilyScopedTx, familyId: string, accountId: string) {
  const own = await tx
    .select({ id: profileGuardians.healthProfileId })
    .from(profileGuardians)
    .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.accountId, accountId)));
  if (own.length === 0) return { ok: true } as const;
  const profiles = await tx
    .select({
      id: healthProfiles.id,
      needsGuardian: sql<boolean>`COALESCE(extract(year FROM clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int - (CASE WHEN ${healthProfiles.birthYear} ~ '^[0-9]{4}$' THEN (${healthProfiles.birthYear})::int END) < 18, false)
      AND NOT EXISTS (SELECT 1 FROM accounts WHERE health_profile_id=${healthProfiles.id})`,
    })
    .from(healthProfiles)
    .where(
      inArray(
        healthProfiles.id,
        own.map((row) => row.id),
      ),
    )
    .orderBy(asc(healthProfiles.id))
    .for('update');
  const blocked: string[] = [];
  for (const profile of profiles) {
    const guardians = await tx
      .select({ id: profileGuardians.accountId })
      .from(profileGuardians)
      .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.healthProfileId, profile.id)));
    if (profile.needsGuardian && guardians.every((row) => row.id === accountId)) blocked.push(profile.id);
  }
  if (blocked.length > 0)
    return { ok: false, code: 'ERR_LAST_GUARDIAN', details: { profileIds: blocked } } as const;
  for (const profile of profiles) {
    if (!profile.needsGuardian) {
      await tx.execute(sql`SELECT set_config('app.allow_clear_guardians', ${profile.id}, true)`);
    }
  }
  await tx
    .delete(profileGuardians)
    .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.accountId, accountId)));
  return { ok: true } as const;
}
