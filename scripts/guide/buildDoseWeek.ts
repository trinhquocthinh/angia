import { buildReminders, SAMPLE_PROFILES } from './guideScreenshotData.js';

type Reminder = ReturnType<typeof buildReminders>[number];

const shiftDate = (iso: string, days: number) => {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// Hôm nay giữ trạng thái thật để xác nhận; ngày khác chỉ xem (ngày tới chưa có lời nhắc, như API SPEC-089).
function toSlot(row: Reminder, date: string, today: string) {
  const isToday = date === today;
  return {
    reminderId: date > today ? null : row.id,
    slot: row.slot,
    scheduledAt: row.scheduledAt.replace(row.date, date),
    medications: row.medications,
    confirmation: isToday ? row.confirmation : null,
    canConfirm: isToday && row.canConfirm,
    canUndo: isToday && row.canUndo,
  };
}

// Tuần mẫu cho ảnh Hướng dẫn: Chủ nhật để trống để minh họa ngày không có liều.
export function buildDoseWeek(today: string, profileIds?: readonly string[]) {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = shiftDate(today, -weekday);
  const profiles = SAMPLE_PROFILES.filter((profile) => !profileIds || profileIds.includes(profile.id));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(from, index);
    return {
      date,
      profiles:
        index === 6
          ? []
          : profiles
              .map((profile) => ({
                profileId: profile.id,
                displayName: profile.displayName,
                birthYear: profile.birthYear,
                slots: buildReminders(today, profile.id).map((row) => toSlot(row, date, today)),
              }))
              .filter((profile) => profile.slots.length > 0),
    };
  });
  return { from, to: days[6]!.date, today, days };
}
