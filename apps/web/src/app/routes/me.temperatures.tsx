import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/temperatures')({
  component: function MeTemperaturesRoute() {
    return <SelfProfilePage section="temperatures" />;
  },
});
