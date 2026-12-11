import { lazy, Suspense } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ProfileTabSkeleton } from '@src/features/profiles/presentation/components/ProfileTabSkeleton';

const MedicationsPage = lazy(() =>
  import('@src/features/medications/presentation/MedicationsPage').then((module) => ({
    default: module.MedicationsPage,
  })),
);

export const Route = createFileRoute('/profiles/$profileId_/medications')({
  component: function MedicationsRoute() {
    const { profileId } = Route.useParams();
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full px-4 pt-3 lg:px-8 lg:py-12">
            <ProfileTabSkeleton label="thuốc" withHeader />
          </div>
        }
      >
        <MedicationsPage key={profileId} profileId={profileId} />
      </Suspense>
    );
  },
});
