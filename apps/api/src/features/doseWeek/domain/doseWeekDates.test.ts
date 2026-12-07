import { describe, expect, it } from 'vitest';
import { doseWeekDates } from './doseWeekDates.js';

describe('Ngày lịch của tuần (SPEC-089)', () => {
  it('Chủ nhật vẫn thuộc tuần bắt đầu Thứ 2 trước đó, kể cả qua năm', () => {
    expect(doseWeekDates('2027-01-03')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });
  it('tuần được chọn giữ nguyên Thứ 2 và luôn đủ 7 ngày qua tháng nhuận', () => {
    expect(doseWeekDates('2028-03-20', '2028-02-28')).toEqual([
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
      '2028-03-02',
      '2028-03-03',
      '2028-03-04',
      '2028-03-05',
    ]);
  });
});
