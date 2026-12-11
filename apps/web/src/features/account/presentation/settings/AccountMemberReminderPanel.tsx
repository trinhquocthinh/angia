import { MedicationRequestError } from '@src/features/medications/application/MedicationRequestError';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { useSelfDoseSlots } from '@src/features/reminders/application/useSelfDoseSlots';
import { createSelfDoseSlotRepository } from '@src/features/reminders/infrastructure/createSelfDoseSlotRepository';
import { DoseSlotSettingsForm } from '@src/features/reminders/presentation/DoseSlotSettingsForm';
import { ReminderDeviceLink } from '@src/features/reminders/presentation/ReminderDeviceLink';
import { ReminderSettingSection } from '@src/features/reminders/presentation/ReminderSettingSection';
import '@src/shared/styles/reminders.css';

const selfDoseSlots = createSelfDoseSlotRepository();

export function AccountMemberReminderPanel({ session }: { session: ProfileSession }) {
  const slots = useSelfDoseSlots(selfDoseSlots, session);
  if (!session.account.healthProfileId) {
    return (
      <p className="rounded-2xl border border-border bg-bg p-4 text-body text-text-secondary">
        Tài khoản chưa liên kết hồ sơ sức khỏe.
      </p>
    );
  }
  const consentBlocked =
    slots.query.error instanceof MedicationRequestError && slots.query.error.code === 'ERR_CONSENT_REQUIRED';
  if (consentBlocked) {
    return (
      <p role="alert" className="rounded-2xl border border-border bg-bg p-4 text-body text-text-secondary">
        Hồ sơ chưa được đồng ý lưu dữ liệu nên chưa chỉnh được giờ nhắc thuốc.
      </p>
    );
  }
  const activeSlotCount = slots.query.data ? slots.query.data.length : null;
  return (
    <div className="flex flex-col gap-4">
      <ReminderSettingSection
        title="Khung giờ nhắc"
        subtitle="4 buổi trong ngày · Giờ Việt Nam"
        badge={activeSlotCount !== null ? `${activeSlotCount}/4 buổi` : undefined}
        query={slots.query}
        loadingText="Đang tải khung giờ nhắc…"
      >
        {(saved) => (
          <DoseSlotSettingsForm
            key={`self:${saved.map((item) => `${item.slot}=${item.time}`).join(',')}`}
            saved={saved}
            pending={slots.save.isPending}
            serverError={slots.save.error?.message ?? null}
            done={slots.save.isSuccess}
            submitLabel="Lưu giờ nhắc thuốc"
            onSubmit={(value) => slots.save.mutate(value)}
          />
        )}
      </ReminderSettingSection>
      <p className="text-caption text-text-secondary">
        Thông báo nhắc sẽ gửi trực tiếp tới tài khoản của bạn.
      </p>
      <ReminderDeviceLink csrf={session.csrfToken} />
    </div>
  );
}
