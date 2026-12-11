import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/lab-results')({
  component: function MeLabResultsRoute() {
    return <SelfProfilePage section="lab-results" />;
  },
});
