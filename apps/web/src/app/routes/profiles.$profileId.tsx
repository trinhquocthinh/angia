import { createFileRoute, Navigate } from '@tanstack/react-router';
import { ProfileEntryPage } from '@src/features/profiles/presentation/ProfileEntryPage';

export const Route = createFileRoute('/profiles/$profileId')({
  validateSearch: (search: Record<string, unknown>): { section?: 'health' } =>
    search.section === 'health' ? { section: 'health' } : {},
  component: function ProfileEntryRoute() {
    const { profileId } = Route.useParams();
    const { section } = Route.useSearch();
    if (section === 'health') {
      return <Navigate to="/profiles/$profileId/health" params={{ profileId }} replace />;
    }
    return <ProfileEntryPage key={profileId} profileId={profileId} />;
  },
});
