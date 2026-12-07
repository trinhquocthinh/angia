import type { DoseWeek } from '@angia/contracts';
import type { StoredDayReminder } from '@src/features/doseConfirmations/application/ports.js';
import { reminderConfirmationState } from '@src/features/doseConfirmations/application/reminderConfirmationState.js';
import type {
  DoseActor,
  DoseAudience,
} from '@src/features/doseConfirmations/domain/doseConfirmationAccess.js';
import { toReminderMedication } from '@src/features/myReminders/application/toReminderMedication.js';
import type { FamilyAccount } from '@src/features/reminders/domain/ReminderRecipient.js';
import type { FutureDoseProfile } from '../domain/FutureDoseProfile.js';
import { planFutureDoseSlots } from '../domain/planFutureDoseSlots.js';
import type { DoseWeekProfileRow } from './ports.js';

export interface PreparedDoseProfile {
  profile: DoseWeekProfileRow;
  reminders: StoredDayReminder[];
  audience: DoseAudience;
  future: FutureDoseProfile | null;
}

export function assembleDoseWeek(
  dates: string[],
  today: string,
  actor: DoseActor,
  accounts: FamilyAccount[],
  prepared: PreparedDoseProfile[],
): DoseWeek {
  return {
    from: dates[0]!,
    to: dates[6]!,
    today,
    days: dates.map((date) => ({
      date,
      profiles: prepared.flatMap(({ profile, reminders, audience, future }) => {
        const slots =
          date > today
            ? future
              ? planFutureDoseSlots(future, accounts, date)
              : []
            : reminders
                .filter((r) => r.date === date)
                .map((reminder) => ({
                  reminderId: reminder.id,
                  slot: reminder.slot,
                  scheduledAt: reminder.scheduledAt,
                  medications: reminder.medications.map(toReminderMedication),
                  ...reminderConfirmationState(reminder, actor, audience, reminder.confirmation, today),
                }));
        if (slots.length === 0) return [];
        const { profileId, displayName, birthYear } = profile;
        return [
          {
            profileId,
            displayName,
            birthYear,
            slots: slots.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
          },
        ];
      }),
    })),
  };
}
