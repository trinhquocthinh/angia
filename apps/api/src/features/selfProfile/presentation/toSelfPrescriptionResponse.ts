import { selfPrescriptionDetailSchema, type SelfPrescriptionDetail } from '@angia/contracts';
import type { Prescription } from '@src/features/prescriptions/domain/Prescription.js';

// SPEC-042 / BR-005 ngoại lệ 5: loại bỏ sourceDocumentId trước khi trả cho thành viên tự xem.
export function toSelfPrescriptionResponse(prescription: Prescription): SelfPrescriptionDetail {
  return selfPrescriptionDetailSchema.parse({
    id: prescription.id,
    healthProfileId: prescription.healthProfileId,
    issuedDate: prescription.issuedDate,
    revisitDate: prescription.revisitDate,
    facility: prescription.facility,
    diagnosis: prescription.diagnosis,
    manualWithoutSource: prescription.manualWithoutSource,
    createdAt: prescription.createdAt.toISOString(),
    items: prescription.items,
  });
}
