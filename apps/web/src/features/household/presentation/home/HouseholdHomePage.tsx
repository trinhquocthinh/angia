import { useState } from 'react';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { InvitationManagerDialog } from '@src/features/profiles/presentation/components/InvitationManagerDialog';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { HouseholdHomeCard } from './HouseholdHomeCard';
import { useHouseholdHomeController } from './useHouseholdHomeController';
import './household-home.css';

const profilesRepository = createProfilesRepository();

export function HouseholdHomePage() {
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const session = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(profilesRepository, session.data);
  const hasFamily = Boolean(session.data?.family && session.data.role);
  const scope = session.data?.family ? `${session.data.account.id}:${session.data.family.id}` : 'none';
  const cardProps = useHouseholdHomeController({
    familyName: session.data?.family?.name ?? '',
    viewerRole: session.data?.role ?? 'member',
    scope,
    hasFamily,
    csrfToken: session.data?.csrfToken ?? '',
  });

  if (!session.data?.family || !session.data.role) return null;

  const profiles = session.data.role === 'main' ? (workspace.profiles.data ?? []) : [];
  const linking = profiles.find(
    (profile) =>
      profile.id === linkingId && profile.familyId === session.data?.family?.id && !profile.hasLinkedAccount,
  );

  return (
    <ProfileFrame session={session.data} profiles={workspace.profiles.data ?? []} logout={workspace.logout}>
      <HouseholdHomeCard
        {...cardProps}
        profiles={session.data.role === 'main' ? profiles : undefined}
        onLinkProfile={(profile: ProfileListItem) => setLinkingId(profile.id)}
      />
      {linking && (
        <InvitationManagerDialog
          key={`${session.data.account.id}:${session.data.family.id}:${linking.id}`}
          profile={linking}
          session={session.data}
          repository={profilesRepository}
          onClose={() => setLinkingId(null)}
        />
      )}
    </ProfileFrame>
  );
}
