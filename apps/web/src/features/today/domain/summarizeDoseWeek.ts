import { formatVietnamTime } from './weekCalendar';

export type WeeklySlotKind = 'morning' | 'noon' | 'afternoon' | 'evening';

type SlotMedication = {
  name: string;
  strength: string | null;
  quantityPerDose: string | null;
  doseUnit: string | null;
};

type SlotConfirmation = {
  reminderId: string;
  profileId: string;
  date: string;
  slot: WeeklySlotKind;
  confirmedBy: { accountId: string | null; displayName: string };
  confirmedAt: string;
};

export type WeeklyDoseSlot = {
  reminderId: string | null;
  slot: WeeklySlotKind;
  scheduledAt: string;
  medications: SlotMedication[];
  confirmation: SlotConfirmation | null;
  canConfirm: boolean;
  canUndo: boolean;
};

type WeeklyDoseProfile = {
  profileId: string;
  displayName: string;
  birthYear: number | null;
  slots: WeeklyDoseSlot[];
};

type WeeklyDoseDay = {
  date: string;
  profiles: WeeklyDoseProfile[];
};

type WeeklyDoseView = {
  from: string;
  to: string;
  today: string;
  days: WeeklyDoseDay[];
};

type MemberDaySummary = {
  profileId: string;
  displayName: string;
  birthYear: number | null;
  takenCount: number;
  pendingCount: number;
  totalCount: number;
};

export type DaySummary = {
  takenCount: number;
  pendingCount: number;
  totalCount: number;
  members: MemberDaySummary[];
};

export type TimelineDoseEntry = {
  profile: { profileId: string; displayName: string; birthYear: number | null };
  slot: WeeklyDoseSlot;
  time: string;
};

export type TimelineSlotBlock = {
  slot: WeeklySlotKind;
  label: string;
  timeRange: string;
  memberNames: string[];
  takenCount: number;
  pendingCount: number;
  totalCount: number;
  entries: TimelineDoseEntry[];
};

const SLOT_ORDER: readonly { slot: WeeklySlotKind; label: string }[] = [
  { slot: 'morning', label: 'Sáng' },
  { slot: 'noon', label: 'Trưa' },
  { slot: 'afternoon', label: 'Chiều' },
  { slot: 'evening', label: 'Tối' },
];

// Ngày tới là lịch dùng chưa tới giờ: chỉ đếm số buổi, không có trạng thái dùng (BR-092).
export function doseCountLabel(takenCount: number, pendingCount: number, planned = false): string {
  if (planned) return `${takenCount + pendingCount} buổi`;
  return `Đã dùng ${takenCount} · Chưa dùng ${pendingCount}`;
}

export function summarizeDay(day: WeeklyDoseDay): DaySummary {
  const members: MemberDaySummary[] = day.profiles
    .filter((profile) => profile.slots.length > 0)
    .map((profile) => {
      const takenCount = profile.slots.filter((slot) => slot.confirmation !== null).length;
      const totalCount = profile.slots.length;
      return {
        profileId: profile.profileId,
        displayName: profile.displayName,
        birthYear: profile.birthYear,
        takenCount,
        pendingCount: totalCount - takenCount,
        totalCount,
      };
    });
  const takenCount = members.reduce((sum, item) => sum + item.takenCount, 0);
  const totalCount = members.reduce((sum, item) => sum + item.totalCount, 0);
  return { takenCount, pendingCount: totalCount - takenCount, totalCount, members };
}

export function hasAnyDoseInWeek(week: WeeklyDoseView): boolean {
  return week.days.some((day) => day.profiles.some((profile) => profile.slots.length > 0));
}

export function defaultSelectedDate(week: WeeklyDoseView): string {
  const todayInWeek = week.days.find((day) => day.date === week.today);
  if (todayInWeek) return todayInWeek.date;
  const firstWithDoses = week.days.find((day) => day.profiles.some((profile) => profile.slots.length > 0));
  return firstWithDoses?.date ?? week.days[0]?.date ?? week.from;
}

export function buildDayTimeline(day: WeeklyDoseDay): TimelineSlotBlock[] {
  const blocks: TimelineSlotBlock[] = [];
  for (const { slot, label } of SLOT_ORDER) {
    const entries: TimelineDoseEntry[] = [];
    for (const profile of day.profiles) {
      for (const item of profile.slots) {
        if (item.slot !== slot) continue;
        entries.push({
          profile: {
            profileId: profile.profileId,
            displayName: profile.displayName,
            birthYear: profile.birthYear,
          },
          slot: item,
          time: formatVietnamTime(item.scheduledAt),
        });
      }
    }
    if (!entries.length) continue;
    entries.sort((left, right) => left.slot.scheduledAt.localeCompare(right.slot.scheduledAt));
    const firstTime = entries[0]?.time ?? '';
    const lastTime = entries[entries.length - 1]?.time ?? '';
    const timeRange = firstTime === lastTime ? firstTime : `${firstTime} – ${lastTime}`;
    const memberNames = [...new Set(entries.map((entry) => entry.profile.displayName))];
    const takenCount = entries.filter((entry) => entry.slot.confirmation !== null).length;
    const totalCount = entries.length;
    blocks.push({
      slot,
      label,
      timeRange,
      memberNames,
      takenCount,
      pendingCount: totalCount - takenCount,
      totalCount,
      entries,
    });
  }
  return blocks;
}
