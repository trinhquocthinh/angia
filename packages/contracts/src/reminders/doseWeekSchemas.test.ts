import { describe, expect, it } from 'vitest';
import { doseWeekQuerySchema, doseWeekSchema, doseWeekSlotSchema } from './doseWeekSchemas.js';

describe('Hợp đồng liều trong tuần (SPEC-089)', () => {
  it('chỉ nhận ngày Thứ 2 hợp lệ; cho phép bỏ trống', () => {
    expect(doseWeekQuerySchema.safeParse({}).success).toBe(true);
    expect(doseWeekQuerySchema.safeParse({ from: '2026-12-07' }).success).toBe(true);
    for (const from of ['2026-12-08', '2026-02-30', 'abc'])
      expect(doseWeekQuerySchema.safeParse({ from }).success).toBe(false);
  });
  it('tuần phải có đúng 7 ngày và buổi phải có thuốc', () => {
    expect(
      doseWeekSchema.safeParse({ from: '2026-12-07', to: '2026-12-13', today: '2026-12-07', days: [] })
        .success,
    ).toBe(false);
    expect(
      doseWeekSlotSchema.safeParse({
        reminderId: null,
        slot: 'morning',
        scheduledAt: '2026-12-09T00:00:00Z',
        medications: [],
        confirmation: null,
        canConfirm: false,
        canUndo: false,
      }).success,
    ).toBe(false);
  });
});
