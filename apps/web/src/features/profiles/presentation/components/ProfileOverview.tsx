import { Link } from '@tanstack/react-router';
import { VisitSummaryLink } from '@src/features/visitSummary/presentation/VisitSummaryLink';
import type { ProfileListItem, ProfileSession } from '../../application/ports';
import { ProfileConditionSearch } from './ProfileConditionSearch';
import { ProfileConsentStatus } from './ProfileConsentStatus';
import { ProfileDeleteSection } from './ProfileDeleteSection';
import { ProfileDirectory } from './ProfileDirectory';
import { ProfileEditControls } from './ProfileEditControls';
import { ProfileIdentityHero } from './ProfileIdentityHero';
import { ProfileMetricsStrip } from './ProfileMetricsStrip';

export function ProfileOverview({ profile, session }: { profile: ProfileListItem; session: ProfileSession }) {
  return (
    <div className="profile-overview mx-auto flex max-w-(--app-max-width) flex-col gap-5">
      <Link
        to="/"
        search={{ view: 'profiles' }}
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
      <ProfileIdentityHero
        title={profile.displayName}
        displayName={profile.displayName}
        birthYear={profile.birthYear}
        consentStatus={profile.consentStatus}
        consentIcon="asset"
        actions={
          <>
            <ProfileEditControls profile={profile} session={session} />
            <VisitSummaryLink profileId={profile.id} />
          </>
        }
        summaryStrip={
          profile.consentStatus === 'confirmed' ? (
            <ProfileMetricsStrip
              birthYear={profile.birthYear}
              heightCm={profile.heightCm}
              weightKg={profile.weightKg}
              latestBloodPressure={profile.latestBloodPressure}
              latestBloodGlucose={profile.latestBloodGlucose}
            />
          ) : undefined
        }
        footer={
          profile.consentStatus !== 'confirmed' ? <ProfileConsentStatus profile={profile} /> : undefined
        }
      />
      {session.role === 'main' && profile.consentStatus === 'confirmed' && (
        <ProfileConditionSearch profile={profile} session={session} />
      )}
      <ProfileDirectory profile={profile} session={session} />
      <ProfileDeleteSection profile={profile} session={session} />
    </div>
  );
}
