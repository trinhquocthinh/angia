import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { normalizeName } from '@src/features/prescriptions/domain/normalizeName.js';
import { sealNullableNumeric, sealNullableText, sealText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { medicationCourses } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { ensureDefaultDoseSlots } from '@src/features/reminders/infrastructure/ensureDefaultDoseSlots.js';
import type { MedicationCourse, NewMedicationCourse } from '../domain/MedicationCourse.js';

// Dùng transaction hiện có của lệnh duyệt, không mở transaction riêng hoặc nuốt lỗi ghi DB.
export async function insertMedicationCourses(
  tx: FamilyScopedTx,
  familyId: string,
  inputs: readonly NewMedicationCourse[],
  crypto: FamilyEnvelopeCrypto,
): Promise<MedicationCourse[]> {
  if (inputs.length === 0) return [];
  const t = 'medication_courses';
  const courses = inputs.map((input) => ({
    ...input,
    id: newId(),
    nameNormalized: normalizeName(input.name),
  }));
  await tx.insert(medicationCourses).values(
    courses.map((c) => {
      const ownerId = c.healthProfileId;
      return {
        ...c,
        familyId,
        name: sealText(crypto, familyId, ownerId, t, c.id, 'name', c.name),
        nameNormalized: crypto.blindIndex(t, 'name_normalized', c.name),
        strength: sealNullableText(crypto, familyId, ownerId, t, c.id, 'strength', c.strength ?? null),
        quantityPerDose: sealNullableNumeric(
          crypto,
          familyId,
          ownerId,
          t,
          c.id,
          'quantity_per_dose',
          c.quantityPerDose,
        ),
        doseUnit: sealNullableText(crypto, familyId, ownerId, t, c.id, 'dose_unit', c.doseUnit),
        userIntervalText: null,
        slots: [...c.slots],
      };
    }),
  );
  await ensureDefaultDoseSlots(tx, familyId, inputs[0]!.healthProfileId);
  return courses;
}
