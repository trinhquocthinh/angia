import { shiftIsoDay, vnTimestamp } from './seedFakeFamilyVitalsAndPain.js';

export function buildDemoTimeline(today: string, weeks: number) {
  const count = weeks * 7;
  return Array.from({ length: count }, (_, index) => {
    const date = shiftIsoDay(today, index - count);
    const progress = index / Math.max(1, count - 1);
    const slots = (['morning', 'evening'] as const).map((slot, slotIndex) => {
      const sequence = index * 2 + slotIndex;
      const scheduledAt = vnTimestamp(date, slot === 'morning' ? '07:30' : '20:00');
      return {
        slot,
        scheduledAt,
        confirmedAt:
          sequence % 8 === 3 ? null : new Date(scheduledAt.getTime() + (5 + ((sequence * 7) % 36)) * 60_000),
      };
    });
    return {
      date,
      index,
      slots,
      systolic: Math.round(129 - 6 * progress + ((index * 3) % 7) - 3),
      diastolic: Math.round(81 - 3 * progress + ((index * 2) % 5) - 2),
      pulse: 70 + ((index * 3) % 11),
      glucose: Number((5.2 + ((index * 7) % 13) / 10).toFixed(1)),
      temperature: Number((36.4 + ((index * 3) % 7) / 10).toFixed(1)),
      painLevel: Math.round(6 - 3.5 * progress),
    };
  });
}
