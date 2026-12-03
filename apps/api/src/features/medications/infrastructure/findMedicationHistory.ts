import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { openNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { and, eq, sql } from 'drizzle-orm';
import { resolveDoseInterval } from '@src/features/asNeededDoses/domain/resolveDoseInterval.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import {
  asNeededDoses,
  medicationCourses,
  prescriptionItems,
  prescriptions,
} from '@src/shared/db/schema/index.js';
import type { CurrentMedicationCourse } from '../application/managementPorts.js';
import { openStoredMedicationCourse } from './openStoredMedicationCourse.js';

type HistoryRow = {
  course: typeof medicationCourses.$inferSelect;
  itemId: string | null;
  prescriptionId: string | null;
  itemStrength: string | null;
  issuedDate: string | null;
  minIntervalText: string | null;
  lastDoseAt: Date | null;
};

function mapHistoryRow(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  row: HistoryRow,
): CurrentMedicationCourse {
  const course = openStoredMedicationCourse(crypto, familyId, row.course, row);
  const plainUser = openNullableText(
    crypto,
    familyId,
    row.course.healthProfileId,
    'medication_courses',
    row.course.id,
    'user_interval_text',
    row.course.userIntervalText,
  );
  const plainMin =
    row.itemId && row.prescriptionId
      ? openNullableText(
          crypto,
          familyId,
          row.prescriptionId,
          'prescription_items',
          row.itemId,
          'min_interval_text',
          row.minIntervalText,
        )
      : null;
  return {
    ...course,
    prescriptionIssuedDate: row.issuedDate,
    lastDoseAt: row.lastDoseAt,
    interval: resolveDoseInterval(plainMin, plainUser),
  } as CurrentMedicationCourse;
}

// Mọi trạng thái của hồ sơ; kèm hàm lượng và ngày kê từ đơn nguồn (đợt tự khai báo không có đơn).
// Sắp xếp lại theo tên thuốc trên RAM sau giải mã (Tech Spec §11.2).
export async function findMedicationHistory(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<CurrentMedicationCourse[]> {
  const rows = await tx
    .select({
      course: medicationCourses,
      itemId: prescriptionItems.id,
      prescriptionId: prescriptionItems.prescriptionId,
      itemStrength: prescriptionItems.strength,
      issuedDate: prescriptions.issuedDate,
      minIntervalText: prescriptionItems.minIntervalText,
      lastDoseAt: sql<Date | null>`(SELECT max(${asNeededDoses.givenAt}) FROM ${asNeededDoses}
        WHERE ${asNeededDoses.medicationCourseId} = ${medicationCourses.id})`.mapWith(asNeededDoses.givenAt),
    })
    .from(medicationCourses)
    .leftJoin(
      prescriptionItems,
      and(
        eq(prescriptionItems.id, medicationCourses.prescriptionItemId),
        eq(prescriptionItems.familyId, familyId),
      ),
    )
    .leftJoin(
      prescriptions,
      and(eq(prescriptions.id, prescriptionItems.prescriptionId), eq(prescriptions.familyId, familyId)),
    )
    .where(and(eq(medicationCourses.familyId, familyId), eq(medicationCourses.healthProfileId, profileId)));
  return rows
    .map((row) => mapHistoryRow(crypto, familyId, row))
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
    );
}
