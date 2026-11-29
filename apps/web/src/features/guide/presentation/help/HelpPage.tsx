import { useState } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { ProfileFrame } from '@src/features/profiles/presentation/components/ProfileFrame';
import { parseHelpRoleParam, resolveHelpRole } from '../../application/resolveHelpRole';
import type { GuideViewport } from '../../domain/guideTypes';
import type { TourRole } from '../../domain/tourRole';
import { HelpPageView } from './HelpPageView';

const profilesRepository = createProfilesRepository();

function detectInitialViewport(): GuideViewport {
  if (typeof window !== 'undefined' && window.innerWidth < 768) return 'mobile';
  return 'desktop';
}

export function HelpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(profilesRepository, session.data);
  const [viewport, setViewport] = useState<GuideViewport>(detectInitialViewport);

  if (!session.data) return null;

  const search = location.search as { role?: unknown } | undefined;
  const activeRole = resolveHelpRole(parseHelpRoleParam(search?.role), session.data);
  const main = session.data.role === 'main';
  const profiles = main ? (workspace.profiles.data ?? []) : [];

  const handleSelectRole = (nextRole: TourRole) => {
    void navigate({ to: '/help', search: { role: nextRole } as never, replace: true });
  };

  return (
    <ProfileFrame
      session={session.data}
      profiles={profiles}
      logout={workspace.logout}
      mobileTitle="Hướng dẫn"
    >
      <HelpPageView
        role={activeRole}
        viewport={viewport}
        hasFamily={session.data.family !== null}
        onSelectRole={handleSelectRole}
        onSelectViewport={setViewport}
      />
    </ProfileFrame>
  );
}
