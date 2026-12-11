import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/pain')({
  component: function MePainRoute() {
    return <SelfProfilePage section="pain" />;
  },
});
