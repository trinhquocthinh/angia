import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type { DoseSlot } from '@src/features/prescriptions/domain/Prescription.js';
import { normalizeName } from '@src/features/prescriptions/domain/normalizeName.js';
import { openNullableNumeric, openNullableText, openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { medicationCourses } from '@src/shared/db/schema/index.js';
import type { MedicationCourse } from '../domain/MedicationCourse.js';

type CourseRow = typeof medicationCourses.$inferSelect;

export function openStoredMedicationCourse(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  course: CourseRow,
  itemMeta?: { itemId: string | null; prescriptionId: string | null; itemStrength: string | null },
): MedicationCourse {
  const t = 'medication_courses';
  const ownerId = course.healthProfileId;
  const name = openText(crypto, familyId, ownerId, t, course.id, 'name', course.name);
  const strength =
    openNullableText(crypto, familyId, ownerId, t, course.id, 'strength', course.strength) ??
    (itemMeta?.itemId && itemMeta.prescriptionId
      ? openNullableText(
          crypto,
          familyId,
          itemMeta.prescriptionId,
          'prescription_items',
          itemMeta.itemId,
          'strength',
          itemMeta.itemStrength,
        )
      : null);
  return {
    id: course.id,
    healthProfileId: course.healthProfileId,
    prescriptionItemId: course.prescriptionItemId,
    source: course.source,
    name,
    nameNormalized: normalizeName(name),
    strength,
    quantityPerDose: openNullableNumeric(
      crypto,
      familyId,
      ownerId,
      t,
      course.id,
      'quantity_per_dose',
      course.quantityPerDose,
    ),
    doseUnit: openNullableText(crypto, familyId, ownerId, t, course.id, 'dose_unit', course.doseUnit),
    slots: course.slots as DoseSlot[],
    startDate: course.startDate,
    endDate: course.endDate,
    status: course.status,
  } as MedicationCourse;
}
