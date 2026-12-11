import { Link, Navigate } from '@tanstack/react-router';
import { ProfileHealthHeader } from '@src/features/measurements/presentation/components/ProfileHealthHeader';
import { profileShowsVitals } from '../application/profileShowsVitals';
import { ProfileConsentStatus } from './components/ProfileConsentStatus';
import { ProfileSectionPage } from './components/ProfileSectionPage';

// Bỏ trang trung gian ProfileOverviewPage (E37-S4-T4): hồ sơ đã đồng thuận vào thẳng tab Sức khỏe/Thuốc;
// hồ sơ chưa đồng thuận vẫn giữ đầu hồ sơ + trạng thái đồng thuận và lối quản lý tại /profiles.
export function ProfileEntryPage({ profileId }: { profileId: string }) {
  return (
    <ProfileSectionPage profileId={profileId}>
      {(profile, session) => {
        if (profile.consentStatus === 'confirmed') {
          const to = profileShowsVitals(profile)
            ? '/profiles/$profileId/health'
            : '/profiles/$profileId/medications';
          return <Navigate to={to} params={{ profileId: profile.id }} replace />;
        }
        return (
          <div className="flex flex-col gap-5">
            <ProfileHealthHeader profile={profile} session={session} active="medications" />
            <section className="profile-bento-card flex flex-col gap-4 p-5 sm:p-6">
              <ProfileConsentStatus profile={profile} />
              <Link
                to="/profiles"
                className="inline-flex min-h-btn w-fit items-center rounded-2xl border border-border bg-surface px-4 text-button-secondary font-semibold text-accent hover:bg-accent-soft"
              >
                Quản lý đồng thuận tại danh sách hồ sơ
              </Link>
            </section>
          </div>
        );
      }}
    </ProfileSectionPage>
  );
}
