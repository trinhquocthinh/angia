import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/timeline')({
  component: function MeTimelineRoute() {
    return <SelfProfilePage section="timeline" />;
  },
});
