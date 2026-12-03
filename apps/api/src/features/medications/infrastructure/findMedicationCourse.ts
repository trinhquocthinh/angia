import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { medicationCourses, prescriptionItems } from '@src/shared/db/schema/index.js';
import type { MedicationCourse } from '../domain/MedicationCourse.js';
import { openStoredMedicationCourse } from './openStoredMedicationCourse.js';

export async function findMedicationCourse(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  courseId: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<MedicationCourse | null> {
  const [row] = await tx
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
        eq(medicationCourses.id, courseId),
      ),
    )
    .for('update', { of: medicationCourses });
  if (!row) return null;
  return openStoredMedicationCourse(crypto, familyId, row.course, row);
}
