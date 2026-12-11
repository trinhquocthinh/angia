import { describe, expect, it } from 'vitest';
import { medicationSourceLabel } from './medicationSourceLabel';

describe('Nhãn nguồn gốc đợt thuốc (SPEC-018, E37-S4-T5)', () => {
  it('TC-239: đơn thuốc ưu tiên ngày kê kèm chẩn đoán, dự phòng cơ sở khám, thuốc bổ ghi Tự ghi', () => {
    expect(
      medicationSourceLabel({
        source: 'prescription',
        prescriptionIssuedDate: '2026-12-10',
        prescriptionDiagnosis: 'Viêm mũi họng',
        prescriptionFacility: 'Phòng khám Nhi đồng',
      }),
    ).toBe('Đơn 10/12/2026 · Viêm mũi họng');
    expect(
      medicationSourceLabel({
        source: 'prescription',
        prescriptionIssuedDate: '2026-12-10',
        prescriptionDiagnosis: null,
        prescriptionFacility: 'Phòng khám Nhi đồng',
      }),
    ).toBe('Đơn 10/12/2026 · Phòng khám Nhi đồng');
    expect(
      medicationSourceLabel({
        source: 'prescription',
        prescriptionIssuedDate: '2026-10-01',
        prescriptionDiagnosis: null,
        prescriptionFacility: null,
      }),
    ).toBe('Đơn 01/10/2026');
    expect(
      medicationSourceLabel({
        source: 'prescription',
        prescriptionIssuedDate: null,
        prescriptionDiagnosis: null,
        prescriptionFacility: null,
      }),
    ).toBe('Theo đơn');
    expect(
      medicationSourceLabel({
        source: 'self_reported',
        prescriptionIssuedDate: null,
        prescriptionDiagnosis: null,
        prescriptionFacility: null,
      }),
    ).toBe('Tự ghi · Thuốc bổ / không theo đơn');
  });
});
