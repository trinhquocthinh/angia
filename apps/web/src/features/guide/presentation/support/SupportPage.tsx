import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { SupportPageView } from './SupportPageView';

const profilesRepository = createProfilesRepository();

export function SupportPage() {
  const session = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(profilesRepository, session.data);

  if (!session.data) return null;

  const main = session.data.role === 'main';
  const profiles = main ? (workspace.profiles.data ?? []) : [];

  return (
    <ProfileFrame
      session={session.data}
      profiles={profiles}
      logout={workspace.logout}
      mobileTitle="Trung tâm trợ giúp"
    >
      <SupportPageView />
    </ProfileFrame>
  );
}
