import { lazy, Suspense } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ProfileTabSkeleton } from '@src/features/profiles/presentation/components/ProfileTabSkeleton';

const ProfileHealthPage = lazy(() =>
  import('@src/features/measurements/presentation/ProfileHealthPage').then((module) => ({
    default: module.ProfileHealthPage,
  })),
);

export const Route = createFileRoute('/profiles/$profileId_/health')({
  component: function ProfileHealthTabRoute() {
    const { profileId } = Route.useParams();
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full px-4 pt-3 lg:px-8 lg:py-12">
            <ProfileTabSkeleton label="số đo" withHeader />
          </div>
        }
      >
        <ProfileHealthPage key={profileId} profileId={profileId} />
      </Suspense>
    );
  },
});
