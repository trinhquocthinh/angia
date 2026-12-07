import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { OnboardingTour } from '@src/features/guide/presentation/tour/OnboardingTour';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { useProfileSessionRecovery } from '@src/features/profiles/application/useProfileSessionRecovery';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { HomePage } from '@src/features/profiles/presentation/HomePage';
import { TodayHeader } from './TodayHeader';
import { WeeklyDosesBoard } from './WeeklyDosesBoard';
import '@src/features/profiles/presentation/profiles.css';
import '@src/shared/styles/reminders.css';
import './today.css';

const repository = createProfilesRepository();

function shouldRedirectToHome(session: NonNullable<ReturnType<typeof useCurrentSession>['data']>): boolean {
  return (
    !session.family ||
    session.hasMedicationData === false ||
    (session.role !== 'main' && !session.account.healthProfileId)
  );
}

export function TodayPage() {
  const current = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(repository, current.data);
  useProfileSessionRecovery(workspace.profiles.error);
  const session = current.data;
  if (!session) return null;
  if (shouldRedirectToHome(session)) {
    return (
      <>
        <HomePage />
        <OnboardingTour session={session} firstProfileId={null} />
      </>
    );
  }
  const main = session.role === 'main';
  const profiles = main && workspace.profiles.isSuccess ? workspace.profiles.data : [];
  const singleProfileId = main && profiles.length === 1 ? (profiles[0]?.id ?? null) : null;
  const scopeKey = `${session.account.id}:${session.family?.id ?? ''}:${session.account.healthProfileId}`;
  return (
    <ProfileFrame session={session} profiles={profiles} logout={workspace.logout}>
      <div className="today-shell flex flex-col gap-5 font-sans text-body">
        <TodayHeader main={main} />
        <WeeklyDosesBoard key={scopeKey} session={session} singleProfileId={singleProfileId} />
      </div>
      {(!main || !workspace.profiles.isPending) && (
        <OnboardingTour session={session} firstProfileId={profiles[0]?.id ?? null} />
      )}
    </ProfileFrame>
  );
}
