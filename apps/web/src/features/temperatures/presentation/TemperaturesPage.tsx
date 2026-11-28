import { ProfileHealthHeader } from '@src/features/measurements/presentation/components/ProfileHealthHeader';
import { ProfileSectionPage } from '@src/features/profiles/presentation/components/ProfileSectionPage';
import { TemperatureWorkspace } from './TemperatureWorkspace';

export function TemperaturesPage({ profileId }: { profileId: string }) {
  return (
    <ProfileSectionPage profileId={profileId}>
      {(profile, session) => (
        <div className="flex min-w-0 max-w-full flex-col gap-6">
          <ProfileHealthHeader profile={profile} session={session} active="temperatures" />
          <TemperatureWorkspace
            key={profile.id}
            session={session}
            profileId={profile.id}
            consentConfirmed={profile.consentStatus === 'confirmed'}
          />
        </div>
      )}
    </ProfileSectionPage>
  );
}
