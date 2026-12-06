import { describe, expect, it } from 'vitest';
import { buildCreateProfileRequest, type CreateProfileInput } from './buildCreateProfileRequest';

const base: CreateProfileInput = {
  displayName: 'Bà Trần Thị Hòa',
  birthYear: '1959',
  linkedAccountId: '',
  consent: { checked: true, basis: 'self', respondentName: 'Bà Trần Thị Hòa' },
  heightCm: '153,5',
  weightKg: '51',
  systolic: '132',
  diastolic: '84',
  pulse: '74',
  glucoseValue: '5,8',
  glucoseUnit: 'mmol/L',
};

describe('BR-090 & BR-091 — ghép payload tạo hồ sơ 2 bước', () => {
  it('từ 60 tuổi ở bước 2 gửi đầy đủ chiều cao, cân nặng và lần đo đầu tiên', () => {
    expect(buildCreateProfileRequest(base, 'attestation', 2026, true, false)).toEqual({
      body: {
        displayName: 'Bà Trần Thị Hòa',
        birthYear: 1959,
        consent: {
          kind: 'attestation',
          attestation: true,
          basis: 'self',
          respondentName: 'Bà Trần Thị Hòa',
        },
        heightCm: 153.5,
        weightKg: 51,
        initialMeasurement: {
          bloodPressure: { systolic: 132, diastolic: 84, pulse: 74 },
          bloodGlucose: { value: 5.8, unit: 'mmol/L' },
        },
      },
      errors: {},
      error: '',
    });
  });

  it('bỏ qua bước chỉ số (includeMetrics = false) không gửi heightCm, weightKg, initialMeasurement', () => {
    expect(buildCreateProfileRequest(base, 'attestation', 2026, false, false).body).toEqual({
      displayName: 'Bà Trần Thị Hòa',
      birthYear: 1959,
      consent: {
        kind: 'attestation',
        attestation: true,
        basis: 'self',
        respondentName: 'Bà Trần Thị Hòa',
      },
    });
  });

  it('dưới 60 tuổi gửi chiều cao/cân nặng nhưng tuyệt đối không gửi initialMeasurement', () => {
    const result = buildCreateProfileRequest(
      { ...base, birthYear: '1984', weightKg: '' },
      'attestation',
      2026,
      true,
      false,
    );
    expect(result.body).toEqual({
      displayName: 'Bà Trần Thị Hòa',
      birthYear: 1984,
      consent: {
        kind: 'attestation',
        attestation: true,
        basis: 'self',
        respondentName: 'Bà Trần Thị Hòa',
      },
      heightCm: 153.5,
    });
  });

  it('liên kết tài khoản người khác (invitation) hoặc chưa đồng ý không gửi bất kỳ chỉ số nào', () => {
    const invited = buildCreateProfileRequest(
      { ...base, linkedAccountId: 'other' },
      'invitation',
      2026,
      true,
      false,
    );
    expect(invited.body).toEqual({
      displayName: 'Bà Trần Thị Hòa',
      birthYear: 1959,
      linkedAccountId: 'other',
    });

    const unchecked = buildCreateProfileRequest(
      { ...base, consent: { checked: false, basis: '', respondentName: '' } },
      'attestation',
      2026,
      true,
      false,
    );
    expect(unchecked.body).toEqual({
      displayName: 'Bà Trần Thị Hòa',
      birthYear: 1959,
    });
  });

  it('kèm confirmOutOfRange = true khi người dùng đã xác nhận số đo ngoài khoảng', () => {
    const result = buildCreateProfileRequest(
      { ...base, heightCm: '', weightKg: '', glucoseValue: '', systolic: '300', diastolic: '80', pulse: '' },
      'self',
      2026,
      true,
      true,
    );
    expect(result.body?.initialMeasurement).toEqual({
      bloodPressure: { systolic: 300, diastolic: 80 },
      confirmOutOfRange: true,
    });
  });
});
