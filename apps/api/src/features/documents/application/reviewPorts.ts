import type { ConsentStatus } from '@src/features/profiles/domain/HealthProfile.js';
import type { ConflictCourse } from '@src/features/medications/domain/MedicationConflict.js';
import type {
  MedicationCourse,
  NewMedicationCourse,
} from '@src/features/medications/domain/MedicationCourse.js';
import type { LabResult, NewLabResult } from '@src/features/labResults/domain/LabResult.js';
import type {
  Measurement,
  MeasurementKind,
  NewMeasurement,
} from '@src/features/measurements/domain/Measurement.js';
import type { NewPrescription, Prescription } from '@src/features/prescriptions/domain/Prescription.js';
import type { DocumentStatus, DocumentType, SourceDocument } from '../domain/SourceDocument.js';
import type { ProfileConsent } from './ports.js';

/** Chứng từ kèm trạng thái đồng thuận của hồ sơ chủ (join) để gate không thêm truy vấn. */
type ReviewDocument = SourceDocument & { profileConsentStatus: ConsentStatus };

export interface DocumentFilter {
  statuses?: DocumentStatus[] | undefined;
  profileId?: string | undefined;
  /** Lọc theo lô: sắp theo ngày chứng từ tăng dần, chưa rõ ngày ở cuối (TC-022); trả cả lô. */
  batchId?: string | undefined;
  /** F09a: số bản tối đa của một trang và id chứng từ cuối trang trước. */
  limit: number;
  cursor?: string | undefined;
}
export interface DocumentPage {
  items: SourceDocument[];
  nextCursor: string | null;
}
export interface ReviewStore {
  listDocuments(filter: DocumentFilter): Promise<DocumentPage>;
  /** `lock` khóa dòng FOR UPDATE để hai lệnh duyệt đồng thời không cùng qua kiểm tra trạng thái. */
  findDocument(id: string, options?: { lock: boolean }): Promise<ReviewDocument | null>;
  /** Payload thô của lần trích xuất mới nhất; presentation tự kiểm hợp đồng. */
  findLatestExtraction(documentId: string): Promise<unknown>;
  insertMeasurement(input: NewMeasurement): Promise<Measurement>;
  insertPrescription(input: NewPrescription): Promise<Prescription>;
  /** BR-024: ghi mọi đợt trong cùng transaction với đơn và trạng thái chứng từ. */
  insertMedicationCourses(inputs: readonly NewMedicationCourse[]): Promise<MedicationCourse[]>;
  /** SPEC-027/BR-037: đồng bộ lời nhắc chưa xác nhận trong ngày sau khi đổi đơn/đợt thuốc. */
  reconcileTodayReminders?(profileId: string): Promise<void>;
  /** SPEC-015: khóa theo hồ sơ trước mọi kiểm tra trùng và xung đột thuốc. */
  lockMedicationProfile(profileId: string): Promise<void>;
  /** SPEC-012: giữ khóa đến hết transaction, trước khi kiểm trùng và ghi. */
  lockDuplicateRecord(profileId: string, type: DocumentType, date: string): Promise<void>;
  findMedicationCourses(profileId: string): Promise<ConflictCourse[]>;
  replaceMedicationCourses(profileId: string, ids: readonly string[], endDate: string): Promise<void>;
  insertLabResults(inputs: NewLabResult[]): Promise<LabResult[]>;
  /** Bản ghi đã lưu của hồ sơ trong một ngày để kiểm trùng (SPEC-012), cả bản nhập trực tiếp. */
  findPrescriptionsOn(healthProfileId: string, issuedDate: string): Promise<Prescription[]>;
  findLabResultsOn(healthProfileId: string, resultDate: string): Promise<LabResult[]>;
  findMeasurementsOn(
    healthProfileId: string,
    kind: MeasurementKind,
    measuredOn: string,
  ): Promise<Measurement[]>;
  /** Hồ sơ cùng gia đình (khóa chia sẻ) để nhập trực tiếp không kèm chứng từ. */
  findProfile(id: string): Promise<ProfileConsent | null>;
  /** Ghi ngày chứng từ và loại (nhập tay có thể đổi loại); chỉ cập nhật khi trạng thái còn thuộc `from`. */
  markApproved(
    id: string,
    changes: { documentDate: string; type: DocumentType },
    from: readonly DocumentStatus[],
  ): Promise<SourceDocument>;
}
export interface ReviewRepository {
  withFamily<T>(familyId: string, work: (store: ReviewStore) => Promise<T>): Promise<T>;
}
export interface StoredObject {
  body: ReadableStream<Uint8Array>;
  contentType: string;
  contentLength?: number;
}
export interface ObjectReader {
  get(key: string): Promise<StoredObject | null>;
}
