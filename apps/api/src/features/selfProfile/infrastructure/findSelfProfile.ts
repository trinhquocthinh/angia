import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { openProfileBirthYear, openProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { SelfProfileRow } from '../application/ports.js';

export async function findSelfProfile(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  masterKeys: HealthMasterKeyRing,
): Promise<SelfProfileRow | null> {
  const [row] = await tx
    .select({
      id: healthProfiles.id,
      displayName: healthProfiles.displayName,
      birthYear: healthProfiles.birthYear,
      consentStatus: healthProfiles.consentStatus,
      vitalsEnabled: healthProfiles.vitalsEnabled,
    })
    .from(healthProfiles)
    .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, familyId)));
  if (!row) return null;
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    ...row,
    displayName: openProfileText(crypto, familyId, row.id, 'display_name', row.displayName),
    birthYear: openProfileBirthYear(crypto, familyId, row.id, row.birthYear),
  };
}
