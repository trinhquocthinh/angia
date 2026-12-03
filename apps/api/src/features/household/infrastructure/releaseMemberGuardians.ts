import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { healthProfiles, profileGuardians } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { isMinorProfile, openProfileBirthYear } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';

// Khoá hồ sơ trước khi đếm để hai lệnh hạ/gỡ không cùng bỏ người giám hộ cuối.
export async function releaseMemberGuardians(
  tx: FamilyScopedTx,
  familyId: string,
  accountId: string,
  masterKeys: HealthMasterKeyRing,
) {
  const own = await tx
    .select({ id: profileGuardians.healthProfileId })
    .from(profileGuardians)
    .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.accountId, accountId)));
  if (own.length === 0) return { ok: true } as const;
  const profiles = await tx
    .select({
      id: healthProfiles.id,
      birthYear: healthProfiles.birthYear,
      linked: sql<boolean>`EXISTS (SELECT 1 FROM accounts WHERE health_profile_id=${healthProfiles.id})`,
      vnYear: sql<number>`extract(year FROM clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int`,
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
  const crypto = profiles.some((p) => p.birthYear !== null)
    ? await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId)
    : null;
  const blocked: string[] = [];
  for (const profile of profiles) {
    const birthYear =
      profile.birthYear === null || !crypto
        ? null
        : openProfileBirthYear(crypto, familyId, profile.id, profile.birthYear);
    if (!isMinorProfile(birthYear, profile.vnYear, profile.linked)) continue;
    const guardians = await tx
      .select({ id: profileGuardians.accountId })
      .from(profileGuardians)
      .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.healthProfileId, profile.id)));
    if (guardians.every((row) => row.id === accountId)) blocked.push(profile.id);
  }
  if (blocked.length > 0)
    return { ok: false, code: 'ERR_LAST_GUARDIAN', details: { profileIds: blocked } } as const;
  await tx
    .delete(profileGuardians)
    .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.accountId, accountId)));
  return { ok: true } as const;
}
