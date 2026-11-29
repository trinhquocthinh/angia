import type { SelfReminder } from '@angia/contracts';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { SlotBadgeIcon } from '@src/features/medications/presentation/SlotBadgeIcon';
import { describeReminderSchedule } from '@src/features/myReminders/application/describeReminderSchedule';
import { reminderMedicationLine } from '@src/features/myReminders/application/reminderMedicationLine';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileSectionIcon } from '@src/features/profiles/presentation/components/ProfileSectionIcon';
import { Card } from '@src/shared/ui/card/Card';
import { TodayDoseControl } from './TodayDoseControl';

export function DoseSlotCard({ reminder, session }: { reminder: SelfReminder; session: ProfileSession }) {
  const schedule = describeReminderSchedule(reminder);
  const done = Boolean(reminder.confirmation);
  return (
    <Card className={`today-slot-card ${done ? 'today-slot-card-confirmed' : ''}`}>
      <article className="flex h-full flex-col gap-4 break-words" aria-label={`Buổi ${schedule.slot}`}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <SlotBadgeIcon slot={reminder.slot} />
            <div className="min-w-0">
              <h2 className="auth-heading text-heading-2 font-semibold text-text-primary">{schedule.slot}</h2>
              <p className="text-caption font-semibold text-accent tabular-nums">{schedule.time}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="reminder-pill reminder-pill-muted tabular-nums">
              {reminder.medications.length} thuốc
            </span>
            {done && (
              <span className="reminder-pill reminder-pill-confirmed" aria-hidden="true">
                <AdminIcon name="check_circle" size={15} />
                Xong
              </span>
            )}
          </div>
        </header>
        <ul className="flex flex-col gap-2">
          {reminder.medications.map((medication, index) => (
            <li key={index} className="today-med-item">
              <ProfileSectionIcon name="medication" size={26} />
              <span className="min-w-0 flex-1 text-body font-medium">
                {reminderMedicationLine(medication)}
              </span>
            </li>
          ))}
        </ul>
        <TodayDoseControl reminder={reminder} session={session} />
      </article>
    </Card>
  );
}
