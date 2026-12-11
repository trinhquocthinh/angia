import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { currentVietnamYear } from '@src/features/profiles/application/currentVietnamYear';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { AccountMainReminderPanel } from './AccountMainReminderPanel';
import { AccountMemberReminderPanel } from './AccountMemberReminderPanel';

type Props = {
  session: ProfileSession;
  profiles: readonly ProfileListItem[];
  profilesLoading?: boolean;
  initialProfileId?: string | undefined;
};

const PILL_BASE =
  'min-h-btn cursor-pointer rounded-full px-5 text-button-secondary font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function profilePillLabel(profile: ProfileListItem, currentYear: number): string {
  const age = profile.birthYear !== null ? currentYear - profile.birthYear : null;
  return age !== null && age >= 0 && age <= 130
    ? `${profile.displayName} · ${age} tuổi`
    : profile.displayName;
}

function emptyConfirmedView() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-bg p-4">
      <p className="text-body text-text-secondary">
        Chưa có hồ sơ đã xác nhận đồng thuận để thiết lập giờ nhắc thuốc.
      </p>
      <Link
        to="/"
        search={{ view: 'profiles' }}
        className="inline-flex min-h-12 w-fit items-center rounded-2xl border border-border bg-surface px-4 text-button-secondary font-semibold text-accent hover:bg-accent-soft"
      >
        Mở danh sách hồ sơ
      </Link>
    </div>
  );
}

export function AccountReminderSettingsBody({
  session,
  profiles,
  profilesLoading = false,
  initialProfileId,
}: Props) {
  const confirmed = useMemo(
    () => profiles.filter((profile) => profile.consentStatus === 'confirmed'),
    [profiles],
  );
  const [selectedId, setSelectedId] = useState<string | null>(initialProfileId ?? null);

  if (session.role !== 'main') return <AccountMemberReminderPanel session={session} />;
  if (profilesLoading) {
    return (
      <p role="status" className="text-caption text-text-secondary">
        Đang tải danh sách hồ sơ…
      </p>
    );
  }
  if (confirmed.length === 0) return emptyConfirmedView();
  const active = confirmed.find((profile) => profile.id === selectedId) ?? confirmed[0]!;
  const currentYear = currentVietnamYear();

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Chọn hồ sơ" className="flex flex-wrap items-center gap-2.5">
        {confirmed.map((profile) => {
          const isSelected = profile.id === active.id;
          const tone = isSelected
            ? 'bg-accent text-on-accent shadow-xs'
            : 'border border-border bg-surface text-text-secondary hover:bg-accent-soft hover:text-text-primary';
          return (
            <button
              key={profile.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(profile.id)}
              className={`${PILL_BASE} ${tone}`}
            >
              {profilePillLabel(profile, currentYear)}
            </button>
          );
        })}
      </div>
      <AccountMainReminderPanel
        key={`${session.account.id}:${session.family?.id}:${active.id}`}
        profile={active}
        session={session}
      />
    </div>
  );
}
