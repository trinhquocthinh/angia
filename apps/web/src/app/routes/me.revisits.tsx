import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/revisits')({
  component: function MeRevisitsRoute() {
    return <SelfProfilePage section="revisits" />;
  },
});
