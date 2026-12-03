import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { openNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { and, eq } from 'drizzle-orm';
import { medicationCourses, prescriptionItems } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { AsNeededCourse } from '../domain/AsNeededDose.js';

// Khóa chia sẻ đợt để lệnh dừng đợt đồng thời không đổi hiệu lực giữa lúc kiểm và lúc ghi.
export async function findAsNeededCourse(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  courseId: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<AsNeededCourse | null> {
  const [row] = await tx
    .select({
      id: medicationCourses.id,
      prescriptionItemId: medicationCourses.prescriptionItemId,
      prescriptionId: prescriptionItems.prescriptionId,
      slots: medicationCourses.slots,
      startDate: medicationCourses.startDate,
      endDate: medicationCourses.endDate,
      minIntervalText: prescriptionItems.minIntervalText,
      userIntervalText: medicationCourses.userIntervalText,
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
        eq(medicationCourses.id, courseId),
        eq(medicationCourses.familyId, familyId),
        eq(medicationCourses.healthProfileId, profileId),
      ),
    )
    .for('share', { of: medicationCourses });
  if (!row) return null;
  return toAsNeededCourse(crypto, familyId, profileId, row);
}

function toAsNeededCourse(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  row: {
    id: string;
    prescriptionItemId: string | null;
    prescriptionId: string | null;
    slots: string[];
    startDate: string;
    endDate: string | null;
    minIntervalText: string | null;
    userIntervalText: string | null;
  },
): AsNeededCourse {
  const { prescriptionId, ...rest } = row;
  return {
    ...rest,
    minIntervalText:
      row.prescriptionItemId && prescriptionId
        ? openNullableText(
            crypto,
            familyId,
            prescriptionId,
            'prescription_items',
            row.prescriptionItemId,
            'min_interval_text',
            row.minIntervalText,
          )
        : null,
    userIntervalText: openNullableText(
      crypto,
      familyId,
      profileId,
      'medication_courses',
      row.id,
      'user_interval_text',
      row.userIntervalText,
    ),
  };
}
