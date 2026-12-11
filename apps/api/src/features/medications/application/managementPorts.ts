import type { DoseInterval } from '@src/features/asNeededDoses/domain/AsNeededDose.js';
import type { Prescription } from '@src/features/prescriptions/domain/Prescription.js';
import type { MedicationCourse } from '../domain/MedicationCourse.js';
import type { MedicationStore } from './ports.js';
/** Đợt kèm ngày kê của đơn nguồn (null với đợt tự khai báo) cho danh mục E4-S4-T1;
 * thẻ "Khi cần" kèm liều gần nhất và khoảng cách có nguồn (SPEC-047), null với đợt khác. */
export type CurrentMedicationCourse = MedicationCourse & {
  readonly prescriptionIssuedDate: string | null;
  readonly prescriptionId: string | null;
  readonly prescriptionDiagnosis: string | null;
  readonly prescriptionFacility: string | null;
  readonly lastDoseAt: Date | null;
  readonly interval: DoseInterval | null;
};
interface MedicationManagementStore extends MedicationStore {
  /** Mọi đợt của hồ sơ, mọi trạng thái; bên gọi lọc theo ngày bằng SPEC-018. */
  findMedicationHistory(profileId: string): Promise<CurrentMedicationCourse[]>;
  findMedicationCourse(profileId: string, courseId: string): Promise<MedicationCourse | null>;
  /** Đơn đã lưu của đúng hồ sơ (kèm dòng) để Dùng lại đơn (SPEC-029). */
  findPrescription(profileId: string, prescriptionId: string): Promise<Prescription | null>;
  stopMedicationCourse(
    profileId: string,
    courseId: string,
    endDate: string,
  ): Promise<MedicationCourse | null>;
}
export interface MedicationManagementRepository {
  withFamily<T>(familyId: string, work: (store: MedicationManagementStore) => Promise<T>): Promise<T>;
}
export type MedicationClock = () => Date;
export interface StopCourseRequest {
  familyId: string;
  profileId: string;
  courseId: string;
  stopDate: string;
}
export type StopCourseOutcome =
  | { ok: true; value: MedicationCourse }
  | {
      ok: false;
      code: 'ERR_NOT_FOUND' | 'ERR_CONSENT_REQUIRED' | 'ERR_INVALID_STATE_TRANSITION' | 'ERR_VALIDATION';
    };
