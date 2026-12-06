import { describe, expect, it } from 'vitest';
import type { Measurement } from '../../measurements/domain/Measurement.js';
import { profileLatestMeasurements } from './profileLatestMeasurements.js';

const bp: Measurement = {
  id: 'm',
  healthProfileId: 'p',
  kind: 'blood_pressure',
  systolic: 120,
  diastolic: 80,
  pulse: null,
  glucoseValue: null,
  glucoseUnit: null,
  sourceDocumentId: null,
  manualWithoutSource: true,
  measuredOn: '2026-12-06',
  measuredTime: '08:00',
  createdAt: new Date(),
};

describe('Tóm tắt lần đo gần nhất', () => {
  it('TC-972: chỉ trả chỉ số, đơn vị và thời điểm', () => {
    expect(
      profileLatestMeasurements(bp, { ...bp, kind: 'glucose', glucoseValue: 108, glucoseUnit: 'mg/dL' }),
    ).toEqual({
      latestBloodPressure: {
        systolic: 120,
        diastolic: 80,
        pulse: null,
        measuredOn: bp.measuredOn,
        measuredTime: '08:00',
      },
      latestBloodGlucose: { value: 108, unit: 'mg/dL', measuredOn: bp.measuredOn, measuredTime: '08:00' },
    });
  });
  it('TC-972: không có dữ liệu hoặc dữ liệu thiếu trả null', () => {
    expect(profileLatestMeasurements()).toEqual({ latestBloodPressure: null, latestBloodGlucose: null });
    expect(profileLatestMeasurements({ ...bp, systolic: null }, bp)).toEqual({
      latestBloodPressure: null,
      latestBloodGlucose: null,
    });
  });
});
