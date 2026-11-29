import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { OnboardingTour } from '@src/features/guide/presentation/tour/OnboardingTour';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { useProfileSessionRecovery } from '@src/features/profiles/application/useProfileSessionRecovery';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { HomePage } from '@src/features/profiles/presentation/HomePage';
import { Button } from '@src/shared/ui/button/Button';
import { TodayHeader } from './TodayHeader';
import { TodayProfiles } from './TodayProfiles';
import { TodaySelf } from './TodaySelf';
import '@src/features/profiles/presentation/profiles.css';
import '@src/shared/styles/reminders.css';
import './today.css';

const repository = createProfilesRepository();

export function TodayPage() {
  const current = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(repository, current.data);
  useProfileSessionRecovery(workspace.profiles.error);
  const session = current.data;
  if (!session) return null;
  if (!session.family || (session.role !== 'main' && !session.account.healthProfileId)) {
    return (
      <>
        <HomePage />
        <OnboardingTour session={session} firstProfileId={null} />
      </>
    );
  }
  const main = session.role === 'main';
  const profiles = main && workspace.profiles.isSuccess ? workspace.profiles.data : [];
  return (
    <ProfileFrame session={session} profiles={profiles} logout={workspace.logout}>
      <div className="today-shell flex flex-col gap-5 font-sans text-body">
        <TodayHeader familyName={session.family.name} main={main} />
        {main ? (
          workspace.profiles.isError ? (
            <div role="alert" className="today-status-card flex flex-col items-start gap-4">
              <p className="text-danger">Không thể tải hồ sơ gia đình.</p>
              <Button
                variant="secondary"
                disabled={workspace.profiles.isFetching}
                onClick={() => void workspace.profiles.refetch()}
              >
                Thử lại
              </Button>
            </div>
          ) : workspace.profiles.isPending ? (
            <div className="today-status-card flex flex-col gap-3">
              <p role="status" className="text-text-secondary">
                Đang tải hồ sơ gia đình…
              </p>
              <div className="reminder-skeleton-bar w-2/3" aria-hidden="true" />
              <div className="reminder-skeleton-bar w-1/2" aria-hidden="true" />
            </div>
          ) : (
            <TodayProfiles
              key={`${session.account.id}:${session.family.id}:${session.account.healthProfileId}`}
              session={session}
              profiles={profiles}
            />
          )
        ) : (
          <TodaySelf
            key={`${session.account.id}:${session.family.id}:${session.account.healthProfileId}`}
            session={session}
          />
        )}
      </div>
      {(!main || !workspace.profiles.isPending) && (
        <OnboardingTour session={session} firstProfileId={profiles[0]?.id ?? null} />
      )}
    </ProfileFrame>
  );
}
