import { describe, expect, it } from 'vitest';
import {
  formatDayNumber,
  formatFullVietnameseDate,
  formatShortVietnameseDate,
  formatVietnamTime,
  formatWeekRange,
  shiftIsoDate,
  weekdayLabels,
} from './weekCalendar';

describe('Lịch tuần tiếng Việt (SPEC-089)', () => {
  it('SPEC-089: dịch ngày lịch tuần trước/sau đúng cả khi qua tháng và qua năm', () => {
    expect(shiftIsoDate('2026-12-07', -7)).toBe('2026-11-30');
    expect(shiftIsoDate('2026-12-07', 7)).toBe('2026-12-14');
    expect(shiftIsoDate('2026-12-28', 7)).toBe('2027-01-04');
  });

  it('SPEC-089: định dạng khoảng tuần, thứ trong tuần và giờ Việt Nam chính xác', () => {
    expect(formatWeekRange('2026-12-07', '2026-12-13')).toBe('07/12 – 13/12/2026');
    expect(formatWeekRange('2026-12-28', '2027-01-03')).toBe('28/12/2026 – 03/01/2027');
    expect(weekdayLabels('2026-12-07')).toEqual({ full: 'Thứ 2', short: 'T2' });
    expect(weekdayLabels('2026-12-13')).toEqual({ full: 'Chủ nhật', short: 'CN' });
    expect(formatDayNumber('2026-12-07')).toBe('07');
    expect(formatShortVietnameseDate('2026-12-07')).toBe('Thứ 2, 07/12');
    expect(formatFullVietnameseDate('2026-12-13')).toBe('Chủ nhật, 13/12/2026');
    expect(formatVietnamTime('2026-12-07T00:12:00.000Z')).toBe('07:12');
    expect(formatVietnamTime('2026-12-07T14:00:00.000Z')).toBe('21:00');
  });
});
