import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import { healthProfiles, profileGuardians, reminderRecipients } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { isMinorProfile, openProfileBirthYear } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';

// Chỉ dùng trong withFamilyScope. Hồ sơ trẻ lấy giám hộ hiện tại, không fallback sang chỉ định cũ.
export async function listEffectiveRecipientIds(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  masterKeys: HealthMasterKeyRing,
): Promise<string[]> {
  const [profile] = await tx
    .select({
      id: healthProfiles.id,
      birthYear: healthProfiles.birthYear,
      linked: sql<boolean>`EXISTS (SELECT 1 FROM accounts a WHERE a.health_profile_id = ${healthProfiles.id})`,
      vnYear: sql<number>`extract(year FROM clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int`,
    })
    .from(healthProfiles)
    .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, familyId)));
  if (!profile) return [];
  const birthYear =
    profile.birthYear === null
      ? null
      : openProfileBirthYear(
          await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
          familyId,
          profile.id,
          profile.birthYear,
        );
  if (isMinorProfile(birthYear, profile.vnYear, profile.linked)) {
    const rows = await tx
      .select({ accountId: profileGuardians.accountId })
      .from(profileGuardians)
      .where(and(eq(profileGuardians.familyId, familyId), eq(profileGuardians.healthProfileId, profileId)))
      .orderBy(asc(profileGuardians.accountId));
    return rows.map((r) => r.accountId);
  }
  const rows = await tx
    .select({ accountId: reminderRecipients.accountId })
    .from(reminderRecipients)
    .where(and(eq(reminderRecipients.familyId, familyId), eq(reminderRecipients.healthProfileId, profileId)))
    .orderBy(asc(reminderRecipients.accountId));
  return rows.map((r) => r.accountId);
}
