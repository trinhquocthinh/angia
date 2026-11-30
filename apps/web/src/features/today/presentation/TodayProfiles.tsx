import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import { ProfileSectionIcon } from '@src/features/profiles/presentation/components/ProfileSectionIcon';
import { ProfileSwitcher } from './ProfileSwitcher';
import { TodayDoses } from './TodayDoses';
import { TodaySelf } from './TodaySelf';

type Props = { session: ProfileSession; profiles: ProfileListItem[] };

export function TodayProfiles({ session, profiles }: Props) {
  const [selection, setSelection] = useState<string | null>(null);
  const ownId = session.account.healthProfileId;
  const selectedId = selection ?? ownId;
  const profile = profiles.find((item) => item.id === selectedId && item.familyId === session.family?.id);
  const own = ownId && selectedId === ownId;
  return (
    <>
      <ProfileSwitcher profiles={profiles} selectedId={selectedId} onSelect={setSelection} />
      {own ? (
        <TodaySelf key={ownId} session={session} />
      ) : profile ? (
        <section className="flex flex-col gap-4">
          <div className="today-profile-banner">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="reminder-ceramic-avatar reminder-ceramic-avatar-sm" aria-hidden="true">
                <ProfileAgeAvatar displayName={profile.displayName} birthYear={profile.birthYear} size={44} />
              </span>
              <div className="min-w-0">
                <p className="text-caption font-semibold text-text-secondary">Hồ sơ đang xem</p>
                <h2 className="auth-heading text-heading-2 font-semibold break-words text-text-primary">
                  {profile.displayName}
                </h2>
              </div>
            </div>
            <Link
              to="/profiles/$profileId/reminders"
              params={{ profileId: profile.id }}
              className="today-notice-link"
            >
              Cài đặt nhắc thuốc
            </Link>
          </div>
          <TodayDoses key={profile.id} session={session} target={{ kind: 'profile', profile }} />
        </section>
      ) : (
        <div className="today-notice-card flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <span className="reminder-clay-emblem" aria-hidden="true">
              <ProfileSectionIcon name="notifications" size={38} />
            </span>
            <p className="text-body font-medium text-text-primary">
              {profiles.length ? 'Chọn hồ sơ để xem liều hôm nay.' : 'Chưa có hồ sơ nào.'}
            </p>
          </div>
          <Link to="/" search={{ view: 'profiles' }} className="today-notice-link shrink-0">
            Hồ sơ gia đình
          </Link>
        </div>
      )}
    </>
  );
}
