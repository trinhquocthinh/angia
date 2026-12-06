import { describe, expect, it } from 'vitest';
import { createHealthProfileRequestSchema, updateHealthProfileRequestSchema } from './profileRequests.js';

describe('Chỉ số cơ thể và lần đo đầu tiên', () => {
  it.each([
    { heightCm: 30, weightKg: 1 },
    { heightCm: 250, weightKg: 300 },
    { heightCm: 165.5, weightKg: 58.4 },
    { heightCm: null, weightKg: null },
  ])('TC-964: giữ nguyên chỉ số hợp lệ %j', (metrics) => {
    expect(
      createHealthProfileRequestSchema.parse({ displayName: 'Mẹ', birthYear: 1950, ...metrics }),
    ).toMatchObject(metrics);
    expect(updateHealthProfileRequestSchema.parse(metrics)).toEqual(metrics);
  });
  it.each([
    { heightCm: 29.9 },
    { heightCm: 250.1 },
    { heightCm: 165.25 },
    { weightKg: 0.9 },
    { weightKg: 300.1 },
    { weightKg: 58.15 },
  ])('TC-965: từ chối chỉ số sai %j', (metrics) => {
    expect(
      createHealthProfileRequestSchema.safeParse({ displayName: 'Mẹ', birthYear: 1950, ...metrics }).success,
    ).toBe(false);
    expect(updateHealthProfileRequestSchema.safeParse(metrics).success).toBe(false);
  });
  it('TC-967: giữ số đo và xác nhận ngoài khoảng', () => {
    const initialMeasurement = {
      bloodPressure: { systolic: 120, diastolic: 80, pulse: 70 },
      bloodGlucose: { value: 6.2, unit: 'mmol/L' },
      confirmOutOfRange: true,
    };
    expect(
      createHealthProfileRequestSchema.parse({ displayName: 'Mẹ', birthYear: 1950, initialMeasurement }),
    ).toHaveProperty('initialMeasurement', initialMeasurement);
  });
});
