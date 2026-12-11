import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import '@src/features/profiles/presentation/profiles.css';
import { canManageProfileGuardians } from '@src/features/profiles/application/canManageProfileGuardians';
import { profileShowsVitals } from '@src/features/profiles/application/profileShowsVitals';
import { currentVietnamYear } from '@src/features/profiles/application/currentVietnamYear';
import { ProfileEditControls } from '@src/features/profiles/presentation/components/ProfileEditControls';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { VisitSummaryLink } from '@src/features/visitSummary/presentation/VisitSummaryLink';
import type { Measurement } from '../../application/ports';
import { ManualEntryLink } from './ManualEntryLink';
import { ProfileHeaderMetrics } from './ProfileHeaderMetrics';
import { ProfileTabs, type ProfileTabKey } from './ProfileTabs';

type Props = {
  profile: ProfileListItem;
  session: ProfileSession;
  latest?: Measurement | null;
  active?: ProfileTabKey;
  actions?: ReactNode;
};

const NAME_LINK_CLASS =
  'inline-flex min-h-11 items-center rounded-lg text-inherit no-underline transition-colors hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const ACTIONS_CLASS =
  'flex w-full flex-wrap items-center gap-2 overflow-visible border-t border-border pt-2.5 sm:pt-3 @5xl:w-auto @5xl:shrink-0 @5xl:flex-nowrap @5xl:self-center @5xl:border-t-0 @5xl:pt-0 [&>*]:max-w-full sm:[&>*]:shrink-0 sm:[&_a]:whitespace-nowrap sm:[&_button]:whitespace-nowrap';

// Đầu trang các mục con hồ sơ theo chuẩn Stitch 460d955e (E37-S4-T4): bỏ trang trung gian, gộp chỉ số gọn dưới tên.
export function ProfileHealthHeader({ profile, session, active = 'health', actions }: Props) {
  const showsVitals = profileShowsVitals(profile);
  const showsGuardians = canManageProfileGuardians(profile, session);
  const age = typeof profile.birthYear === 'number' ? currentVietnamYear() - profile.birthYear : null;
  const confirmed = profile.consentStatus === 'confirmed';
  const defaultTab = showsVitals ? '/profiles/$profileId/health' : '/profiles/$profileId/medications';

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 sm:gap-4">
      <Link
        to="/profiles"
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-full px-2 text-body font-semibold text-accent transition-colors hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <img
          src="/images/household/stitch/forgot-arrow_back.svg"
          alt=""
          width={18}
          height={18}
          aria-hidden="true"
          className="shrink-0"
        />
        Hồ sơ
      </Link>
      <section className="@container profile-bento-card min-w-0 max-w-full p-3.5 sm:p-5 lg:p-6">
        <div className="flex flex-col justify-between gap-3 sm:gap-4 @5xl:flex-row @5xl:items-center">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <ProfileHeaderAvatar profile={profile} confirmed={confirmed} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="auth-heading break-words text-heading-2 font-semibold tracking-tight text-text-primary sm:text-heading-1">
                  <Link to={defaultTab} params={{ profileId: profile.id }} className={NAME_LINK_CLASS}>
                    {profile.displayName}
                  </Link>
                </h1>
                {age !== null && (
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent">
                    {age} tuổi
                  </span>
                )}
              </div>
              <ProfileHeaderMetrics profile={profile} showsVitals={showsVitals} confirmed={confirmed} />
            </div>
          </div>
          <div className={ACTIONS_CLASS}>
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

function ProfileHeaderAvatar({ profile, confirmed }: { profile: ProfileListItem; confirmed: boolean }) {
  return (
    <span className="profile-ceramic-avatar h-13 w-13 sm:h-[68px] sm:w-[68px]" aria-hidden="true">
      <ProfileAgeAvatar displayName={profile.displayName} birthYear={profile.birthYear} size={68} eager />
      {confirmed && (
        <span className="profile-ceramic-badge">
          <AdminIcon name="verified_user" size={14} />
        </span>
      )}
    </span>
  );
}
