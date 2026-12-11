import { describe, expect, it } from 'vitest';
import { findNextScheduledDay } from './findNextScheduledDay';

describe('findNextScheduledDay (SPEC-089)', () => {
  it('tìm ngày đầu tiên sau today trong tuần có liều và đếm đúng tổng số buổi', () => {
    const next = findNextScheduledDay({
      today: '2026-12-07',
      days: [
        { date: '2026-12-07', profiles: [] },
        {
          date: '2026-12-08',
          profiles: [{ slots: [{ slot: 'morning' }] }, { slots: [{ slot: 'evening' }] }],
        },
        { date: '2026-12-09', profiles: [{ slots: [{ slot: 'morning' }] }] },
      ],
    });
    expect(next).toEqual({ date: '2026-12-08', slotCount: 2 });
  });

  it('trả null khi tuần không có ngày nào sau today có liều', () => {
    expect(
      findNextScheduledDay({
        today: '2026-12-07',
        days: [
          { date: '2026-12-07', profiles: [{ slots: [{ slot: 'morning' }] }] },
          { date: '2026-12-08', profiles: [] },
        ],
      }),
    ).toBeNull();
  });
});
