import { DAILY_SLOTS } from '@src/features/reminders/domain/DoseSlotConfig.js';
import type { FamilyAccount } from '@src/features/reminders/domain/ReminderRecipient.js';
import { resolveReminderRecipients } from '@src/features/reminders/domain/resolveReminderRecipients.js';
import type { FutureDoseProfile } from './FutureDoseProfile.js';

// SPEC-089/027: hiệu lực chỉ theo khoảng ngày, buổi có giờ và có người nhận hiện hành; không ghi DB.
export function planFutureDoseSlots(profile: FutureDoseProfile, accounts: FamilyAccount[], date: string) {
  if (!profile.consentConfirmed) return [];
  const audience = resolveReminderRecipients(profile.profileId, accounts, profile.assignedAccountIds);
  if (audience.recipients.length === 0) return [];
  const active = profile.courses.filter(
    (c) => c.startDate <= date && (c.endDate === null || c.endDate >= date),
  );
  return DAILY_SLOTS.flatMap((slot) => {
    const time = profile.slotTimes[slot];
    const courses = active.filter((c) => c.slots.includes(slot));
    if (!time || courses.length === 0) return [];
    return [
      {
        reminderId: null,
        slot,
        scheduledAt: new Date(`${date}T${time}:00+07:00`).toISOString(),
        medications: courses
          .map(({ name, strength, quantityPerDose, doseUnit }) => ({
            name,
            strength,
            quantityPerDose,
            doseUnit,
          }))
          .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
        confirmation: null,
        canConfirm: false,
        canUndo: false,
      },
    ];
  }).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
}
