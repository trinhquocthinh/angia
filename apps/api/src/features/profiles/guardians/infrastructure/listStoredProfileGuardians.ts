import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import { accounts, healthProfiles, profileGuardians } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { isMinorProfile, openProfileBirthYear } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { GuardianActor, ListProfileGuardiansResult } from '../application/ports.js';

export async function listStoredProfileGuardians(
  tx: FamilyScopedTx,
  actor: GuardianActor & { familyId: string },
  profileId: string,
  masterKeys: HealthMasterKeyRing,
): Promise<ListProfileGuardiansResult> {
  const [profile] = await tx
    .select({
      id: healthProfiles.id,
      birthYear: healthProfiles.birthYear,
      linked: sql<boolean>`EXISTS (SELECT 1 FROM accounts linked WHERE linked.health_profile_id = ${healthProfiles.id} AND linked.family_id = ${healthProfiles.familyId})`,
      vnYear: sql<number>`extract(year FROM clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int`,
    })
    .from(healthProfiles)
    .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, actor.familyId)));
  if (!profile) return { ok: false, code: 'ERR_NOT_FOUND' };
  if (profile.birthYear === null) return { ok: true, guardians: [] };
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, actor.familyId);
  const birthYear = openProfileBirthYear(crypto, actor.familyId, profile.id, profile.birthYear);
  if (!isMinorProfile(birthYear, profile.vnYear, profile.linked)) return { ok: true, guardians: [] };

  const rows = await tx
    .select({ accountId: accounts.id, displayName: accounts.displayName })
    .from(profileGuardians)
    .innerJoin(
      accounts,
      and(eq(accounts.id, profileGuardians.accountId), eq(accounts.familyId, profileGuardians.familyId)),
    )
    .where(
      and(eq(profileGuardians.familyId, actor.familyId), eq(profileGuardians.healthProfileId, profileId)),
    )
    .orderBy(asc(profileGuardians.createdAt), asc(profileGuardians.accountId));
  return {
    ok: true,
    guardians: rows.map((row) => ({
      accountId: row.accountId,
      displayName: row.displayName,
      isMe: row.accountId === actor.accountId,
    })),
  };
}
