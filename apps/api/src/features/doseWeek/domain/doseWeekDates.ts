// Dùng UTC cho phép cộng ngày lịch; today đã được đổi sang ngày Việt Nam ở application.
export function doseWeekDates(today: string, from?: string): string[] {
  const start = new Date(`${from ?? today}T00:00:00Z`);
  if (!from) start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, offset) =>
    new Date(start.getTime() + offset * 86400000).toISOString().slice(0, 10),
  );
}
