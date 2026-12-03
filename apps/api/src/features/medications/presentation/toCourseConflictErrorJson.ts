import { errorJson } from '@src/shared/http/errorResponse.js';
import type { MedicationConflict } from '../domain/MedicationConflict.js';

// Chỉ xuất trường cần đối soát; không trả toàn bộ row DB, phạm vi gia đình hoặc blind index hmac1.*.
export function toCourseConflictErrorJson(conflicts: readonly MedicationConflict[]) {
  for (const conflict of conflicts) {
    if (conflict.nameNormalized.startsWith('hmac1.')) {
      throw new Error('Không được lộ blind index hmac1 ra phản hồi xung đột');
    }
  }
  return errorJson('ERR_COURSE_CONFLICT_UNRESOLVED', {
    conflicts: conflicts.map((conflict) => ({
      itemIndexes: conflict.itemIndexes,
      nameNormalized: conflict.nameNormalized,
      courses: conflict.courses.map((c) => ({
        id: c.id,
        name: c.name,
        strength: c.strength ?? null,
        quantityPerDose: c.quantityPerDose,
        doseUnit: c.doseUnit,
        slots: c.slots,
        startDate: c.startDate,
        endDate: c.endDate,
      })),
    })),
  });
}
