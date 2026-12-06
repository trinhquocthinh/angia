import { describe, expect, it } from 'vitest';
import { validBodyMetrics } from './validBodyMetrics.js';

describe('Giới hạn chỉ số cơ thể', () => {
  it.each([
    {},
    { heightCm: null, weightKg: null },
    { heightCm: 30, weightKg: 1 },
    { heightCm: 250, weightKg: 300 },
    { heightCm: 165.3, weightKg: 58.4 },
  ])('TC-964: chấp nhận chỉ số hợp lệ %j', (input) => expect(validBodyMetrics(input)).toBe(true));
  it.each([
    { heightCm: 29.9 },
    { heightCm: 250.1 },
    { weightKg: 0.9 },
    { weightKg: 300.1 },
    { heightCm: NaN },
    { weightKg: Infinity },
    { heightCm: 165.25 },
    { weightKg: 58.15 },
    { heightCm: 165.00000000001 },
  ])('TC-965: từ chối chỉ số sai, kể cả phần thập phân rất nhỏ %j', (input) =>
    expect(validBodyMetrics(input)).toBe(false),
  );
});
