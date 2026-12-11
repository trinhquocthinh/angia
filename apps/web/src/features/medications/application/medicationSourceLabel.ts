import type { CurrentMedicationCourse } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';

type SourceCourse = Pick<CurrentMedicationCourse, 'source' | 'prescriptionIssuedDate'> & {
  prescriptionDiagnosis?: string | null;
  prescriptionFacility?: string | null;
};

// Nguồn gốc đợt thuốc (SPEC-018, Stitch 446ffb55): ưu tiên ngày kê + chẩn đoán, dự phòng cơ sở khám.
export function medicationSourceLabel(course: SourceCourse): string {
  if (course.source === 'self_reported') return 'Tự ghi · Thuốc bổ / không theo đơn';
  const base = course.prescriptionIssuedDate ? `Đơn ${formatDay(course.prescriptionIssuedDate)}` : 'Theo đơn';
  const context = course.prescriptionDiagnosis?.trim() || course.prescriptionFacility?.trim() || null;
  return context ? `${base} · ${context}` : base;
}
