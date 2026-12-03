import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq, sql } from 'drizzle-orm';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { openProfileBirthYear } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';

// Hồ sơ đang liên kết không có giám hộ; không gỡ liên kết trẻ trước khi có quy trình chọn giám hộ.
export async function canUnlinkStoredProfile(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  masterKeys: HealthMasterKeyRing,
): Promise<boolean> {
  const [profile] = await tx
    .select({
      birthYear: healthProfiles.birthYear,
      vnYear: sql<number>`extract(year FROM clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int`,
    })
    .from(healthProfiles)
    .where(and(eq(healthProfiles.familyId, familyId), eq(healthProfiles.id, profileId)))
    .for('update');
  if (!profile) return false;
  if (profile.birthYear === null) return true;
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  const birthYear = openProfileBirthYear(crypto, familyId, profileId, profile.birthYear);
  return !(birthYear !== null && profile.vnYear - birthYear < 18);
}
