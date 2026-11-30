import { describe, expect, it } from 'vitest';
import { events } from '../test/fixtures.test-helper';
import { filterTimelineEvents, groupTimelineByDay, timelineFilterCounts } from './groupTimelineByDay';

describe('Nhóm cây theo ngày và lọc nhanh cho Dòng thời gian', () => {
  it('gom các sự kiện cùng ngày thành 1 nhánh ngày và giữ nguyên thứ tự API', () => {
    const allSameDay = groupTimelineByDay(events);
    expect(allSameDay).toHaveLength(1);
    expect(allSameDay[0]!.date).toBe('2026-10-30');
    expect(allSameDay[0]!.events).toHaveLength(events.length);

    const multiDay = groupTimelineByDay([
      events[0]!,
      { ...events[1]!, date: '2026-10-30' },
      { ...events[2]!, date: '2026-10-28' },
    ]);
    expect(multiDay).toHaveLength(2);
    expect(multiDay[0]!.date).toBe('2026-10-30');
    expect(multiDay[0]!.events.map((item) => item.kind)).toEqual(['prescription', 'lab_result']);
    expect(multiDay[1]!.date).toBe('2026-10-28');
  });

  it('phân loại sự kiện và lọc đúng từng nhóm bộ lọc', () => {
    const counts = timelineFilterCounts(events);
    expect(counts.all).toBe(6);
    expect(counts.medications).toBe(3);
    expect(counts.labs).toBe(1);
    expect(counts.vitals).toBe(1);
    expect(counts.revisits).toBe(1);

    expect(filterTimelineEvents(events, 'all')).toHaveLength(6);
    expect(filterTimelineEvents(events, 'labs').map((item) => item.kind)).toEqual(['lab_result']);
    expect(filterTimelineEvents(events, 'medications')).toHaveLength(3);
  });
});
