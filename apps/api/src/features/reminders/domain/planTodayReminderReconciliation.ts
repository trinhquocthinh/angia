import { DAILY_SLOTS, type DailySlot } from './DoseSlotConfig.js';
import type { FamilyAccount } from './ReminderRecipient.js';
import { resolveReminderRecipients } from './resolveReminderRecipients.js';

type TodayCourseSnapshot = {
  id: string;
  name: string;
  strength: string | null;
  quantityPerDose: string | null;
  doseUnit: string | null;
  slots: readonly string[];
  startDate: string;
  endDate: string | null;
};

type TodayReminderMedication = {
  courseId: string;
  name: string;
  strength: string | null;
  quantityPerDose: string | null;
  doseUnit: string | null;
};

export type TodayReminderProfileSnapshot = {
  profileId: string;
  consentConfirmed: boolean;
  slotTimes: Partial<Record<DailySlot, string>>;
  courses: readonly TodayCourseSnapshot[];
  assignedAccountIds: readonly string[];
};

export type ExistingTodayReminder = {
  id: string;
  slot: DailySlot;
  scheduledAt: Date;
  sentAt: Date | null;
  hasConfirmation: boolean;
};

export type TodayReminderReconcileAction =
  | { kind: 'insert'; slot: DailySlot; scheduledAt: Date; medications: TodayReminderMedication[] }
  | {
      kind: 'update';
      id: string;
      slot: DailySlot;
      scheduledAt: Date | null;
      medications: TodayReminderMedication[];
    }
  | { kind: 'delete'; id: string; slot: DailySlot };

type SlotTarget = { scheduledAt: Date; medications: TodayReminderMedication[] };

const isActiveOn = (course: TodayCourseSnapshot, date: string) =>
  course.startDate <= date && (course.endDate === null || course.endDate >= date);

const toMedication = (course: TodayCourseSnapshot): TodayReminderMedication => ({
  courseId: course.id,
  name: course.name,
  strength: course.strength,
  quantityPerDose: course.quantityPerDose,
  doseUnit: course.doseUnit,
});

function buildSlotTargets(
  profile: TodayReminderProfileSnapshot,
  familyAccounts: readonly FamilyAccount[],
  today: string,
): Map<DailySlot, SlotTarget> {
  const targets = new Map<DailySlot, SlotTarget>();
  if (!profile.consentConfirmed) return targets;
  const audience = resolveReminderRecipients(
    profile.profileId,
    [...familyAccounts],
    [...profile.assignedAccountIds],
  );
  if (audience.recipients.length === 0) return targets;
  const active = profile.courses.filter((course) => isActiveOn(course, today));
  for (const slot of DAILY_SLOTS) {
    const time = profile.slotTimes[slot];
    if (!time) continue;
    const matched = active.filter((course) => course.slots.includes(slot));
    if (matched.length === 0) continue;
    const medications = matched
      .map(toMedication)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.courseId.localeCompare(b.courseId));
    targets.set(slot, { scheduledAt: new Date(`${today}T${time}:00+07:00`), medications });
  }
  return targets;
}

// SPEC-027/BR-037: đối chiếu lời nhắc trong ngày hiện tại khi hồ sơ có thay đổi thuốc/giờ/người nhận/đồng thuận.
// Buổi đã xác nhận giữ nguyên bất biến; chưa tồn tại chỉ sinh khi scheduledAt > now; đã gửi chỉ cập nhật medications.
export function planTodayReminderReconciliation(
  profile: TodayReminderProfileSnapshot,
  familyAccounts: readonly FamilyAccount[],
  existing: readonly ExistingTodayReminder[],
  today: string,
  now: Date,
): TodayReminderReconcileAction[] {
  const targets = buildSlotTargets(profile, familyAccounts, today);
  const existingBySlot = new Map(existing.map((row) => [row.slot, row]));
  const actions: TodayReminderReconcileAction[] = [];

  for (const slot of DAILY_SLOTS) {
    const row = existingBySlot.get(slot);
    const target = targets.get(slot);
    if (row?.hasConfirmation) continue;
    if (!row) {
      if (target && target.scheduledAt.getTime() > now.getTime()) {
        actions.push({
          kind: 'insert',
          slot,
          scheduledAt: target.scheduledAt,
          medications: target.medications,
        });
      }
      continue;
    }
    if (!target) {
      actions.push({ kind: 'delete', id: row.id, slot });
      continue;
    }
    actions.push({
      kind: 'update',
      id: row.id,
      slot,
      scheduledAt: row.sentAt === null ? target.scheduledAt : null,
      medications: target.medications,
    });
  }

  return actions;
}
