import { describe, expect, it } from 'vitest';
import { isChristmasSeason } from './isChristmasSeason';

describe('Kiểm tra khoảng thời gian mùa Noel theo giờ Việt Nam', () => {
  it('trả false lúc 30/11 23:59 giờ Việt Nam', () => {
    expect(isChristmasSeason(new Date('2026-11-30T23:59:59+07:00'))).toBe(false);
    expect(isChristmasSeason(new Date('2026-11-30T16:59:59Z'))).toBe(false);
  });

  it('trả true lúc 01/12 00:00 giờ Việt Nam dù UTC vẫn là ngày 30/11', () => {
    expect(isChristmasSeason(new Date('2026-12-01T00:00:00+07:00'))).toBe(true);
    expect(isChristmasSeason(new Date('2026-11-30T17:00:00Z'))).toBe(true);
  });

  it('trả true lúc 26/12 23:59 giờ Việt Nam', () => {
    expect(isChristmasSeason(new Date('2026-12-26T23:59:59+07:00'))).toBe(true);
    expect(isChristmasSeason(new Date('2026-12-26T16:59:59Z'))).toBe(true);
  });

  it('trả false lúc 27/12 00:00 giờ Việt Nam dù UTC vẫn là ngày 26/12', () => {
    expect(isChristmasSeason(new Date('2026-12-27T00:00:00+07:00'))).toBe(false);
    expect(isChristmasSeason(new Date('2026-12-26T17:00:00Z'))).toBe(false);
  });

  it.each([2024, 2025, 2027, 2030])('áp dụng tự động cho năm %i bất kỳ', (year) => {
    expect(isChristmasSeason(new Date(`${year}-11-30T23:59:00+07:00`))).toBe(false);
    expect(isChristmasSeason(new Date(`${year}-12-01T00:00:00+07:00`))).toBe(true);
    expect(isChristmasSeason(new Date(`${year}-12-15T12:00:00+07:00`))).toBe(true);
    expect(isChristmasSeason(new Date(`${year}-12-26T23:59:00+07:00`))).toBe(true);
    expect(isChristmasSeason(new Date(`${year}-12-27T00:00:00+07:00`))).toBe(false);
  });

  it('trả false cho tháng khác và ngày không hợp lệ', () => {
    expect(isChristmasSeason(new Date('2026-01-01T00:00:00+07:00'))).toBe(false);
    expect(isChristmasSeason(new Date('2026-06-15T10:00:00+07:00'))).toBe(false);
    expect(isChristmasSeason(new Date('invalid-date'))).toBe(false);
  });
});
