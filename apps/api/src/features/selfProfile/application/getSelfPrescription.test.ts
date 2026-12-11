import { describe, expect, it, vi } from 'vitest';
import type { Prescription } from '@src/features/prescriptions/domain/Prescription.js';
import type { SelfProfileScope } from './ports.js';
import { getSelfPrescription } from './getSelfPrescription.js';

const prescription: Prescription = {
  id: '00000000-0000-4000-8000-000000000010',
  healthProfileId: '00000000-0000-4000-8000-000000000002',
  sourceDocumentId: '00000000-0000-4000-8000-000000000099',
  issuedDate: '2026-12-10',
  revisitDate: '2026-12-13',
  facility: 'Phòng khám Nhi đồng',
  diagnosis: 'Viêm mũi họng',
  manualWithoutSource: false,
  createdAt: new Date('2026-12-10T01:00:00.000Z'),
  items: [],
};

function makeScope(consentStatus: 'confirmed' | 'withdrawn' | null, found: Prescription | null) {
  const findPrescription = vi.fn().mockResolvedValue(found);
  const scope = {
    medications: {
      withFamily: vi.fn((_familyId: string, work: (store: unknown) => Promise<unknown>) =>
        work({
          findProfile: vi.fn().mockResolvedValue(consentStatus ? { consentStatus } : null),
          findPrescription,
        }),
      ),
    },
  } as unknown as SelfProfileScope;
  return { scope, findPrescription };
}

describe('TC-570 / SPEC-042 — tự xem chi tiết đơn thuốc của chính hồ sơ', () => {
  it('hồ sơ đã đồng thuận trả đơn thuốc khớp profileId và prescriptionId', async () => {
    const { scope } = makeScope('confirmed', prescription);
    const result = await getSelfPrescription(scope, 'fam-1', prescription.healthProfileId, prescription.id);
    expect(result).toEqual({ ok: true, value: prescription });
  });

  it('hồ sơ chưa đồng thuận hoặc đã rút trả ERR_CONSENT_REQUIRED và không đọc đơn', async () => {
    const { scope, findPrescription } = makeScope('withdrawn', prescription);
    const result = await getSelfPrescription(scope, 'fam-1', prescription.healthProfileId, prescription.id);
    expect(result).toEqual({ ok: false, code: 'ERR_CONSENT_REQUIRED' });
    expect(findPrescription).not.toHaveBeenCalled();
  });

  it('đơn không tồn tại hoặc thuộc hồ sơ khác trả ERR_NOT_FOUND', async () => {
    const { scope } = makeScope('confirmed', null);
    const result = await getSelfPrescription(scope, 'fam-1', prescription.healthProfileId, 'other-id');
    expect(result).toEqual({ ok: false, code: 'ERR_NOT_FOUND' });
  });
});
