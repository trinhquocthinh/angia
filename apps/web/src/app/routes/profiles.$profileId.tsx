import { lazy, Suspense } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ProfileOverviewPage } from '@src/features/profiles/presentation/ProfileOverviewPage';
import { ProfileTabSkeleton } from '@src/features/profiles/presentation/components/ProfileTabSkeleton';
const ProfileHealthPage = lazy(() =>
  import('@src/features/measurements/presentation/ProfileHealthPage').then((module) => ({
    default: module.ProfileHealthPage,
  })),
);

export const Route = createFileRoute('/profiles/$profileId')({
  validateSearch: (search: Record<string, unknown>): { section?: 'health' } =>
    search.section === 'health' ? { section: 'health' } : {},
  component: function ProfileHealthRoute() {
    const { profileId } = Route.useParams();
    const { section } = Route.useSearch();
    return section === 'health' ? (
      <Suspense
        fallback={
          <div className="mx-auto w-full px-4 pt-3 lg:px-8 lg:py-12">
            <ProfileTabSkeleton label="số đo" withHeader />
          </div>
        }
      >
        <ProfileHealthPage key={profileId} profileId={profileId} />
      </Suspense>
    ) : (
      <ProfileOverviewPage key={profileId} profileId={profileId} />
    );
  },
});
