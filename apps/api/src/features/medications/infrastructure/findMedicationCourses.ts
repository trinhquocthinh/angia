import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import { medicationCourses, prescriptionItems } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { ConflictCourse } from '../domain/MedicationConflict.js';
import { openStoredMedicationCourse } from './openStoredMedicationCourse.js';

export async function findMedicationCourses(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<ConflictCourse[]> {
  const rows = await tx
    .select({
      course: medicationCourses,
      itemId: prescriptionItems.id,
      prescriptionId: prescriptionItems.prescriptionId,
      itemStrength: prescriptionItems.strength,
    })
    .from(medicationCourses)
    .leftJoin(
      prescriptionItems,
      and(
        eq(prescriptionItems.id, medicationCourses.prescriptionItemId),
        eq(prescriptionItems.familyId, familyId),
      ),
    )
    .where(
      and(
        eq(medicationCourses.familyId, familyId),
        eq(medicationCourses.healthProfileId, profileId),
        eq(medicationCourses.status, 'active'),
      ),
    )
    .orderBy(medicationCourses.startDate, medicationCourses.id);
  return rows.map((row) => ({
    ...openStoredMedicationCourse(crypto, familyId, row.course, row),
    status: 'active' as const,
  }));
}
