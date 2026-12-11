export type NextScheduledDay = {
  date: string;
  slotCount: number;
};

type ScheduledWeekDay = {
  date: string;
  profiles: readonly { slots: readonly unknown[] }[];
};

// SPEC-089: tìm ngày gần nhất sau hôm nay trong tuần hiện tại có ít nhất một buổi nhắc thuốc.
export function findNextScheduledDay(week: {
  today: string;
  days: readonly ScheduledWeekDay[];
}): NextScheduledDay | null {
  let next: NextScheduledDay | null = null;
  for (const day of week.days) {
    if (day.date <= week.today) continue;
    const slotCount = day.profiles.reduce((sum, profile) => sum + profile.slots.length, 0);
    if (slotCount <= 0) continue;
    if (!next || day.date < next.date) {
      next = { date: day.date, slotCount };
    }
  }
  return next;
}
