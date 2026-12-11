import type { Prescription } from '@src/features/prescriptions/domain/Prescription.js';
import type { SelfProfileScope } from './ports.js';

export type SelfPrescriptionOutcome =
  { ok: true; value: Prescription } | { ok: false; code: 'ERR_NOT_FOUND' | 'ERR_CONSENT_REQUIRED' };

// SPEC-042, BR-005 ngoại lệ 5: đọc chi tiết đơn thuốc đã lưu của chính hồ sơ liên kết (chỉ xem, không ảnh).
export function getSelfPrescription(
  scope: SelfProfileScope,
  familyId: string,
  profileId: string,
  prescriptionId: string,
): Promise<SelfPrescriptionOutcome> {
  return scope.medications.withFamily(familyId, async (store) => {
    const profile = await store.findProfile(profileId);
    if (!profile) return { ok: false, code: 'ERR_NOT_FOUND' };
    if (profile.consentStatus !== 'confirmed') return { ok: false, code: 'ERR_CONSENT_REQUIRED' };
    const prescription = await store.findPrescription(profileId, prescriptionId);
    if (!prescription) return { ok: false, code: 'ERR_NOT_FOUND' };
    return { ok: true, value: prescription };
  });
}
