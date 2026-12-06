import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { asc, eq } from 'drizzle-orm';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { toHealthProfile } from './profileRowMapper.js';

export async function listStoredProfiles(
  tx: FamilyScopedTx,
  familyId: string,
  cryptoFor: () => Promise<FamilyEnvelopeCrypto>,
) {
  const rows = await tx
    .select()
    .from(healthProfiles)
    .where(eq(healthProfiles.familyId, familyId))
    .orderBy(asc(healthProfiles.createdAt), asc(healthProfiles.id));
  if (!rows.length) return [];
  const crypto = await cryptoFor();
  return rows.map((row) => toHealthProfile(row, crypto));
}
