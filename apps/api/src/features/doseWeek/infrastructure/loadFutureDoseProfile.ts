import { canonicalizeNumericString, type HealthMasterKeyRing } from '@angia/crypto';
import { and, eq, gte, isNull, lte, or, sql } from 'drizzle-orm';
import { openNullableText, openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { doseSlots, medicationCourses } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { DailySlot } from '@src/features/reminders/domain/DoseSlotConfig.js';
import type { FutureDoseProfile } from '../domain/FutureDoseProfile.js';

export async function loadFutureDoseProfile(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  assignedAccountIds: string[],
  range: { from: string; to: string },
  masterKeys: HealthMasterKeyRing,
): Promise<FutureDoseProfile> {
  const slots = await tx
    .select({ slot: doseSlots.slot, time: sql<string>`to_char(${doseSlots.timeOfDay}, 'HH24:MI')` })
    .from(doseSlots)
    .where(and(eq(doseSlots.familyId, familyId), eq(doseSlots.healthProfileId, profileId)));
  // Giống worker: không lọc status; đợt dừng/thay thế đã có end_date giới hạn ngày hiệu lực.
  const courses = await tx
    .select()
    .from(medicationCourses)
    .where(
      and(
        eq(medicationCourses.familyId, familyId),
        eq(medicationCourses.healthProfileId, profileId),
        lte(medicationCourses.startDate, range.to),
        or(isNull(medicationCourses.endDate), gte(medicationCourses.endDate, range.from)),
      ),
    )
    .orderBy(medicationCourses.id);
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    profileId,
    consentConfirmed: true,
    assignedAccountIds,
    slotTimes: Object.fromEntries(slots.map((s) => [s.slot as DailySlot, s.time])),
    courses: courses.map((c) => {
      const open = (column: string, value: string | null) =>
        openNullableText(crypto, familyId, profileId, 'medication_courses', c.id, column, value);
      const quantity = open('quantity_per_dose', c.quantityPerDose);
      return {
        name: openText(crypto, familyId, profileId, 'medication_courses', c.id, 'name', c.name),
        strength: open('strength', c.strength),
        quantityPerDose: quantity === null ? null : canonicalizeNumericString(quantity),
        doseUnit: open('dose_unit', c.doseUnit),
        slots: c.slots,
        startDate: c.startDate,
        endDate: c.endDate,
      };
    }),
  };
}
