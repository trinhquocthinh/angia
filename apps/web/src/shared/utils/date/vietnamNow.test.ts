import { describe, expect, it } from 'vitest';
import { vietnamNowInput } from './vietnamNow';

describe('vietnamNowInput', () => {
  it('chuyển đúng UTC sang ngày/giờ Việt Nam (UTC+7), cắt tới phút và xử lý qua ngày mới', () => {
    expect(vietnamNowInput(new Date('2026-11-03T17:30:45.000Z'))).toEqual({
      date: '2026-11-04',
      time: '00:30',
      dateTime: '2026-11-04T00:30',
    });
    expect(vietnamNowInput(new Date('2026-11-03T02:05:12.000Z'))).toEqual({
      date: '2026-11-03',
      time: '09:05',
      dateTime: '2026-11-03T09:05',
    });
  });
});
