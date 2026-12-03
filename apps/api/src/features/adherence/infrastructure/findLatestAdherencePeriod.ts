import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { adherencePeriods } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { AdherencePeriod } from '../domain/AdherencePeriod.js';
import { adherencePeriodColumns, openAdherencePeriod } from './adherencePeriodColumns.js';

export async function findLatestAdherencePeriod(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  medicationNameNormalized: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<AdherencePeriod | null> {
  const digests = crypto.blindIndexAllVersions(
    'adherence_periods',
    'medication_name_normalized',
    medicationNameNormalized,
  );
  const [row] = await tx
    .select(adherencePeriodColumns)
    .from(adherencePeriods)
    .where(
      and(
        eq(adherencePeriods.familyId, familyId),
        eq(adherencePeriods.healthProfileId, profileId),
        inArray(adherencePeriods.medicationNameNormalized, digests),
      ),
    )
    .orderBy(desc(adherencePeriods.fromDate))
    .limit(1);
  return row ? openAdherencePeriod(crypto, familyId, row) : null;
}
