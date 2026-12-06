import type { ReactNode } from 'react';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import { ProfileSectionIcon } from '@src/features/profiles/presentation/components/ProfileSectionIcon';
import '@src/features/profiles/presentation/profiles.css';
import { canManageProfileGuardians } from '@src/features/profiles/application/canManageProfileGuardians';
import { profileShowsVitals } from '@src/features/profiles/application/profileShowsVitals';
import { currentVietnamYear } from '@src/features/profiles/application/currentVietnamYear';
import { ProfileEditControls } from '@src/features/profiles/presentation/components/ProfileEditControls';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { VisitSummaryLink } from '@src/features/visitSummary/presentation/VisitSummaryLink';
import { formatDay, readingText } from '../../application/formatMeasurement';
import type { Measurement } from '../../application/ports';
import { ManualEntryLink } from './ManualEntryLink';
import { ProfileTabs, type ProfileTabKey } from './ProfileTabs';

type Props = {
  profile: ProfileListItem;
  session: ProfileSession;
  latest?: Measurement | null;
  active?: ProfileTabKey;
  actions?: ReactNode;
};

// Đầu trang các mục con hồ sơ theo chuẩn 3D Bento v2.0 (Stitch c5e09b60).
export function ProfileHealthHeader({ profile, session, latest, active = 'health', actions }: Props) {
  const showsVitals = profileShowsVitals(profile);
  const showsGuardians = canManageProfileGuardians(profile, session);
  const age = profile.birthYear ? currentVietnamYear() - profile.birthYear : null;
  const confirmed = profile.consentStatus === 'confirmed';
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 sm:gap-4">
      <section className="@container profile-bento-card min-w-0 max-w-full p-3.5 sm:p-5 lg:p-6">
        <div className="flex flex-col justify-between gap-3 sm:gap-4 @5xl:flex-row @5xl:items-center">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <span className="profile-ceramic-avatar h-13 w-13 sm:h-[68px] sm:w-[68px]" aria-hidden="true">
              <ProfileAgeAvatar
                displayName={profile.displayName}
                birthYear={profile.birthYear}
                size={68}
                eager
              />
              {confirmed && (
                <span className="profile-ceramic-badge">
                  <AdminIcon name="verified_user" size={14} />
                </span>
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="auth-heading break-words text-heading-2 font-semibold tracking-tight text-text-primary sm:text-heading-1">
                  {profile.displayName}
                </h1>
                {age !== null && (
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent">
                    {age} tuổi
                  </span>
                )}
              </div>
              {showsVitals && latest !== undefined && <LatestReading latest={latest} />}
            </div>
          </div>
          <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto border-t border-border/35 pt-2.5 pb-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pt-3 sm:pb-0 @5xl:w-auto @5xl:shrink-0 @5xl:flex-nowrap @5xl:self-center @5xl:border-t-0 @5xl:pt-0 [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&_a]:whitespace-nowrap [&_button]:whitespace-nowrap">
            <ProfileEditControls profile={profile} session={session} />
            {actions}
            <VisitSummaryLink profileId={profile.id} />
            <ManualEntryLink profileId={profile.id} />
          </div>
        </div>
      </section>
      <ProfileTabs
        profileId={profile.id}
        active={active}
        showsVitals={showsVitals}
        showsGuardians={showsGuardians}
      />
    </div>
  );
}

function LatestReading({ latest }: { latest: Measurement | null }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-caption text-text-secondary">
      {latest?.kind === 'glucose' ? (
        <img
          src="/images/profile-sections/metric-glucose.svg"
          alt=""
          width={18}
          height={18}
          decoding="sync"
          aria-hidden="true"
          className="profile-clay-icon h-[18px] w-[18px]"
        />
      ) : (
        <ProfileSectionIcon name="monitor_heart" size={18} />
      )}
      {latest ? (
        <>
          <strong className="tabular-nums text-text-primary">{readingText(latest)}</strong> ·{' '}
          {formatDay(latest.measuredOn)}
          {latest.measuredTime ? ` ${latest.measuredTime}` : ''}
        </>
      ) : (
        'Chưa có số đo đã duyệt'
      )}
    </p>
  );
}
