import { describe, expect, it } from 'vitest';
import { prepareProfileHealth } from './prepareProfileHealth.js';

const consent = {
  kind: 'attestation' as const,
  attestation: true as const,
  basis: 'self' as const,
  respondentName: 'Mẹ',
};
const base = { displayName: 'Mẹ', birthYear: 1967, consent };
const at = new Date('2026-12-31T17:05:00Z');

describe('Chuẩn bị dữ liệu sức khỏe khi tạo hồ sơ', () => {
  it('TC-967: giữ đơn vị gốc và xác nhận ngoài khoảng, ngày giờ qua năm mới Việt Nam', () => {
    expect(
      prepareProfileHealth(
        {
          ...base,
          initialMeasurement: {
            bloodPressure: { systolic: 300, diastolic: 100, pulse: null },
            bloodGlucose: { value: 700, unit: 'mg/dL' },
            confirmOutOfRange: true,
          },
        },
        at,
      ),
    ).toEqual({
      ok: true,
      value: [
        {
          kind: 'blood_pressure',
          systolic: 300,
          diastolic: 100,
          pulse: null,
          glucoseValue: null,
          glucoseUnit: null,
          measuredOn: '2027-01-01',
          measuredTime: '00:05',
          sourceDocumentId: null,
          manualWithoutSource: true,
        },
        {
          kind: 'glucose',
          systolic: null,
          diastolic: null,
          pulse: null,
          glucoseValue: 700,
          glucoseUnit: 'mg/dL',
          measuredOn: '2027-01-01',
          measuredTime: '00:05',
          sourceDocumentId: null,
          manualWithoutSource: true,
        },
      ],
    });
  });
  it('TC-967: thiếu đơn vị trả đúng lỗi nghiệp vụ', () => {
    expect(prepareProfileHealth({ ...base, initialMeasurement: { bloodGlucose: { value: 6 } } }, at)).toEqual(
      { ok: false, code: 'ERR_GLUCOSE_UNIT_REQUIRED' },
    );
  });
  it('TC-968: null là bỏ trống và không đòi đồng thuận khi không ghi sức khỏe', () => {
    expect(
      prepareProfileHealth({ displayName: 'Mẹ', birthYear: 1950, heightCm: null, weightKg: null }, at),
    ).toEqual({ ok: true, value: [] });
  });
});
