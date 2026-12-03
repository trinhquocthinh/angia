import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import type { MedicationCourse } from '@src/features/medications/domain/MedicationCourse.js';
import { openStoredMedicationCourse } from '@src/features/medications/infrastructure/openStoredMedicationCourse.js';
import { medicationCourses, prescriptionItems } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';

export async function findPrescriptionCourses(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  prescriptionId: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<MedicationCourse[]> {
  const rows = await tx
    .select({
      course: medicationCourses,
      itemId: prescriptionItems.id,
      itemPrescriptionId: prescriptionItems.prescriptionId,
      strength: prescriptionItems.strength,
    })
    .from(medicationCourses)
    .innerJoin(
      prescriptionItems,
      and(
        eq(prescriptionItems.id, medicationCourses.prescriptionItemId),
        eq(prescriptionItems.familyId, familyId),
        eq(prescriptionItems.prescriptionId, prescriptionId),
      ),
    )
    .where(and(eq(medicationCourses.familyId, familyId), eq(medicationCourses.healthProfileId, profileId)))
    .orderBy(medicationCourses.startDate, medicationCourses.id);
  return rows.map(({ course, itemId, itemPrescriptionId, strength }) =>
    openStoredMedicationCourse(crypto, familyId, course, {
      itemId,
      prescriptionId: itemPrescriptionId,
      itemStrength: strength,
    }),
  );
}
