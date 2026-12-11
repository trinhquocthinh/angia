import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/health')({
  component: function MeHealthRoute() {
    return <SelfProfilePage section="health" />;
  },
});
