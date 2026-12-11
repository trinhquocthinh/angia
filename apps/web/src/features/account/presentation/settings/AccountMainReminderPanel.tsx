import { canManageProfileGuardians } from '@src/features/profiles/application/canManageProfileGuardians';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { useReminderSetting } from '@src/features/reminders/application/useReminderSetting';
import { createDoseSlotRepository } from '@src/features/reminders/infrastructure/createDoseSlotRepository';
import { DoseSlotSettingsForm } from '@src/features/reminders/presentation/DoseSlotSettingsForm';
import { MinorReminderRecipientsNotice } from '@src/features/reminders/presentation/MinorReminderRecipientsNotice';
import { ReminderDeviceLink } from '@src/features/reminders/presentation/ReminderDeviceLink';
import { ReminderRecipientsSection } from '@src/features/reminders/presentation/ReminderRecipientsSection';
import { ReminderSettingSection } from '@src/features/reminders/presentation/ReminderSettingSection';
import '@src/shared/styles/reminders.css';

const doseSlots = createDoseSlotRepository();
const doseSlotIo = { load: doseSlots.get, store: doseSlots.save };

export function AccountMainReminderPanel({
  profile,
  session,
}: {
  profile: ProfileListItem;
  session: ProfileSession;
}) {
  const slots = useReminderSetting('dose-slots', doseSlotIo, session, profile);
  const showGuardians = canManageProfileGuardians(profile, session);
  const activeSlotCount = slots.query.data ? slots.query.data.length : null;
  return (
    <div className="flex flex-col gap-5">
      <ReminderSettingSection
        title="Khung giờ nhắc"
        subtitle="4 buổi trong ngày · Giờ Việt Nam"
        badge={activeSlotCount !== null ? `${activeSlotCount}/4 buổi` : undefined}
        query={slots.query}
        loadingText="Đang tải khung giờ nhắc…"
      >
        {(saved) => (
          <DoseSlotSettingsForm
            key={`${profile.id}:${saved.map((item) => `${item.slot}=${item.time}`).join(',')}`}
            saved={saved}
            pending={slots.save.isPending}
            serverError={slots.save.error?.message ?? null}
            done={slots.save.isSuccess}
            submitLabel="Lưu giờ nhắc thuốc"
            onSubmit={(value) => slots.save.mutate(value)}
          />
        )}
      </ReminderSettingSection>
      <div className="flex min-w-0 flex-col gap-4">
        {showGuardians ? (
          <MinorReminderRecipientsNotice profileId={profile.id} />
        ) : (
          <ReminderRecipientsSection profile={profile} session={session} />
        )}
        <ReminderDeviceLink csrf={session.csrfToken} />
      </div>
    </div>
  );
}
