import { lazy, Suspense } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const SelfProfilePage = lazy(() =>
  import('@src/features/selfProfile/presentation/SelfProfilePage').then((module) => ({
    default: module.SelfProfilePage,
  })),
);

export const Route = createFileRoute('/me/timeline')({
  component: function MeTimelineRoute() {
    return (
      <Suspense fallback={null}>
        <SelfProfilePage section="timeline" />
      </Suspense>
    );
  },
});
