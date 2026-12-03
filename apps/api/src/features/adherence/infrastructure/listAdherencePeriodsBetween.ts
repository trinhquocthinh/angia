import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { adherencePeriods } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { AdherencePeriod } from '../domain/AdherencePeriod.js';
import { adherencePeriodColumns, openAdherencePeriod } from './adherencePeriodColumns.js';

// SPEC-023: giai đoạn giao với [from, to] (đang mở coi như kéo tới vô hạn); sắp xếp trên RAM sau giải mã.
export async function listAdherencePeriodsBetween(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  from: string,
  to: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<AdherencePeriod[]> {
  const rows = await tx
    .select(adherencePeriodColumns)
    .from(adherencePeriods)
    .where(
      and(
        eq(adherencePeriods.familyId, familyId),
        eq(adherencePeriods.healthProfileId, profileId),
        lte(adherencePeriods.fromDate, to),
        or(isNull(adherencePeriods.toDate), gte(adherencePeriods.toDate, from)),
      ),
    );
  return rows
    .map((row) => openAdherencePeriod(crypto, familyId, row))
    .sort(
      (a, b) =>
        a.medicationNameNormalized.localeCompare(b.medicationNameNormalized) ||
        a.fromDate.localeCompare(b.fromDate) ||
        a.id.localeCompare(b.id),
    );
}
