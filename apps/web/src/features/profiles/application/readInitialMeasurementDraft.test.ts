import { describe, expect, it } from 'vitest';
import {
  detectOutOfRangeFields,
  readInitialMeasurementDraft,
  type InitialMeasurementInput,
} from './readInitialMeasurementDraft';

const empty: InitialMeasurementInput = {
  systolic: '',
  diastolic: '',
  pulse: '',
  glucoseValue: '',
  glucoseUnit: '',
};

describe('BR-091 — kiểm tra lần đo đầu tiên cho thành viên từ 60 tuổi', () => {
  it('để trống tất cả ô trả về undefined để không gửi initialMeasurement', () => {
    expect(readInitialMeasurementDraft(empty, false)).toEqual({ body: undefined, errors: {} });
    expect(readInitialMeasurementDraft({ ...empty, glucoseUnit: 'mmol/L' }, false)).toEqual({
      body: undefined,
      errors: {},
    });
  });

  it('nhận đủ huyết áp (kèm mạch tùy chọn) và đường huyết có đơn vị', () => {
    expect(
      readInitialMeasurementDraft(
        { systolic: '132', diastolic: '84', pulse: '74', glucoseValue: '5,8', glucoseUnit: 'mmol/L' },
        false,
      ),
    ).toEqual({
      body: {
        bloodPressure: { systolic: 132, diastolic: 84, pulse: 74 },
        bloodGlucose: { value: 5.8, unit: 'mmol/L' },
      },
      errors: {},
    });

    expect(
      readInitialMeasurementDraft(
        { systolic: '128', diastolic: '82', pulse: '', glucoseValue: '', glucoseUnit: '' },
        true,
      ),
    ).toEqual({
      body: {
        bloodPressure: { systolic: 128, diastolic: 82 },
        confirmOutOfRange: true,
      },
      errors: {},
    });
  });

  it('báo lỗi khi chỉ nhập một trong hai số tâm thu / tâm trương hoặc nhập mạch không có huyết áp', () => {
    expect(readInitialMeasurementDraft({ ...empty, systolic: '130' }, false).errors.diastolic).toBeTruthy();
    expect(readInitialMeasurementDraft({ ...empty, diastolic: '80' }, false).errors.systolic).toBeTruthy();
    const pulseOnly = readInitialMeasurementDraft({ ...empty, pulse: '72' }, false);
    expect(pulseOnly.errors.systolic).toBeTruthy();
    expect(pulseOnly.errors.diastolic).toBeTruthy();
  });

  it('báo lỗi khi tâm thu không lớn hơn tâm trương hoặc không phải số nguyên dương', () => {
    expect(
      readInitialMeasurementDraft({ ...empty, systolic: '80', diastolic: '80' }, false).errors.systolic,
    ).toContain('lớn hơn');
    expect(
      readInitialMeasurementDraft({ ...empty, systolic: '120.5', diastolic: '80' }, false).errors.systolic,
    ).toBeTruthy();
    expect(
      readInitialMeasurementDraft({ ...empty, systolic: '120', diastolic: '80', pulse: '0' }, false).errors
        .pulse,
    ).toBeTruthy();
  });

  it('báo lỗi khi nhập đường huyết nhưng chưa chọn đơn vị hoặc giá trị không hợp lệ', () => {
    expect(
      readInitialMeasurementDraft({ ...empty, glucoseValue: '108', glucoseUnit: '' }, false).errors
        .glucoseUnit,
    ).toContain('mmol/L');
    expect(
      readInitialMeasurementDraft({ ...empty, glucoseValue: 'abc', glucoseUnit: 'mg/dL' }, false).errors
        .glucoseValue,
    ).toBeTruthy();
  });

  it('xác định đúng các trường nằm ngoài khoảng khả dĩ máy đo (BR-021)', () => {
    expect(
      detectOutOfRangeFields({
        bloodPressure: { systolic: 300, diastolic: 20, pulse: 250 },
        bloodGlucose: { value: 700, unit: 'mg/dL' },
      }),
    ).toEqual(['systolic', 'diastolic', 'pulse', 'glucoseValue']);

    expect(
      detectOutOfRangeFields({
        bloodPressure: { systolic: 132, diastolic: 84, pulse: 72 },
        bloodGlucose: { value: 5.8, unit: 'mmol/L' },
      }),
    ).toEqual([]);
  });
});
