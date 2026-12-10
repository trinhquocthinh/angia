import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { currentVietnamYear } from '@src/features/profiles/application/currentVietnamYear';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import { SidePanel } from '@src/shared/ui/SidePanel';

export type ReminderProfilePickerSheetProps = {
  profiles: readonly ProfileListItem[];
  hiddenUnconfirmedCount: number;
  onClose: () => void;
};

function ProfileOptionRow({
  profile,
  autoFocus,
  onClose,
}: {
  profile: ProfileListItem;
  autoFocus: boolean;
  onClose: () => void;
}) {
  const age = profile.birthYear !== null ? currentVietnamYear() - profile.birthYear : null;
  return (
    <Link
      to="/profiles/$profileId/reminders"
      params={{ profileId: profile.id }}
      onClick={onClose}
      data-autofocus={autoFocus ? '' : undefined}
      className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left transition-colors hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-bg text-body font-semibold text-accent"
          aria-hidden="true"
        >
          <ProfileAgeAvatar displayName={profile.displayName} birthYear={profile.birthYear} size={40} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body font-semibold text-text-primary">
            {profile.displayName}
          </span>
          {age !== null && <span className="block text-caption text-text-secondary">{age} tuổi</span>}
        </span>
      </span>
      <span className="shrink-0 text-text-secondary" aria-hidden="true">
        <AdminIcon name="chevron_right" size={20} />
      </span>
    </Link>
  );
}

// Sheet chọn hồ sơ confirmed để mở trang cài khung giờ nhắc thuốc (SPEC-079/025, Stitch 962888e3).
export function ReminderProfilePickerSheet({
  profiles,
  hiddenUnconfirmedCount,
  onClose,
}: ReminderProfilePickerSheetProps) {
  return (
    <SidePanel
      titleId="reminder-profile-picker-title"
      title="Chọn hồ sơ cài đặt nhắc thuốc"
      subtitle="Chọn người thân để mở trang cài khung giờ nhắc của hồ sơ đó."
      closeLabel="Đóng chọn hồ sơ"
      pending={false}
      onClose={onClose}
    >
      <div className="flex flex-1 flex-col gap-4 px-5 py-5 sm:px-6">
        <ul className="flex flex-col gap-3">
          {profiles.map((profile, index) => (
            <li key={profile.id}>
              <ProfileOptionRow profile={profile} autoFocus={index === 0} onClose={onClose} />
            </li>
          ))}
        </ul>
        {hiddenUnconfirmedCount > 0 && (
          <p className="rounded-2xl border border-border bg-bg p-3.5 text-caption text-text-secondary">
            {hiddenUnconfirmedCount} hồ sơ chưa xác nhận đồng ý nên không hiện ở đây. Bạn có thể hoàn tất đồng
            ý trong mục Hồ sơ.
          </p>
        )}
        <div className="mt-auto pt-1">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-2xl border border-border bg-surface px-5 text-button-secondary font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Đóng
          </button>
        </div>
      </div>
    </SidePanel>
  );
}
