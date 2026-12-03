import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import { adherencePeriods } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { AdherencePeriod } from '../domain/AdherencePeriod.js';
import { adherencePeriodColumns, openAdherencePeriod } from './adherencePeriodColumns.js';

export async function listStoredAdherencePeriods(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<AdherencePeriod[]> {
  const rows = await tx
    .select(adherencePeriodColumns)
    .from(adherencePeriods)
    .where(and(eq(adherencePeriods.familyId, familyId), eq(adherencePeriods.healthProfileId, profileId)));
  return rows
    .map((row) => openAdherencePeriod(crypto, familyId, row))
    .sort(
      (a, b) =>
        a.medicationNameNormalized.localeCompare(b.medicationNameNormalized) ||
        a.fromDate.localeCompare(b.fromDate) ||
        a.id.localeCompare(b.id),
    );
}
