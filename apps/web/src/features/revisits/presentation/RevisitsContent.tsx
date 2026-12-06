import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileHealthHeader } from '@src/features/measurements/presentation/components/ProfileHealthHeader';
import { RevisitSchedule } from './RevisitSchedule';

export function RevisitsContent({ profile, session }: { profile: ProfileListItem; session: ProfileSession }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <ProfileHealthHeader profile={profile} session={session} active="revisits" />
      <h2 className="auth-heading text-heading-2 font-semibold text-accent">Lịch tái khám</h2>
      <RevisitSchedule profile={profile} session={session} />
    </div>
  );
}
