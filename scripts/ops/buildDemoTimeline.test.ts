import { describe, expect, it } from 'vitest';
import { buildDemoTimeline } from './buildDemoTimeline.js';

describe('Lịch dữ liệu demo xác định', () => {
  it.each([1, 2, 4, 8])('Sinh đủ ngày và 85–90%% xác nhận cho %i tuần', (weeks) => {
    const days = buildDemoTimeline('2026-12-06', weeks);
    expect(days).toHaveLength(weeks * 7);
    expect(days.at(-1)?.date).toBe('2026-12-05');
    expect(days).toEqual(buildDemoTimeline('2026-12-06', weeks));
    const slots = days.flatMap((d) => d.slots);
    const ratio = slots.filter((s) => s.confirmedAt !== null).length / slots.length;
    expect(ratio).toBeGreaterThanOrEqual(0.85);
    expect(ratio).toBeLessThanOrEqual(0.9);
    for (const day of days) {
      expect(day.systolic).toBeGreaterThanOrEqual(118);
      expect(day.systolic).toBeLessThanOrEqual(135);
      expect(day.diastolic).toBeGreaterThanOrEqual(74);
      expect(day.diastolic).toBeLessThanOrEqual(86);
      expect(day.pulse).toBeGreaterThanOrEqual(66);
      expect(day.pulse).toBeLessThanOrEqual(80);
      expect(day.glucose).toBeGreaterThanOrEqual(5.2);
      expect(day.glucose).toBeLessThanOrEqual(6.4);
      expect(day.temperature).toBeGreaterThanOrEqual(36.4);
      expect(day.temperature).toBeLessThanOrEqual(37);
      for (const slot of day.slots) {
        if (slot.confirmedAt === null) continue;
        const minutes = (slot.confirmedAt.getTime() - slot.scheduledAt.getTime()) / 60_000;
        expect(minutes).toBeGreaterThanOrEqual(5);
        expect(minutes).toBeLessThanOrEqual(40);
      }
    }
  });
});
