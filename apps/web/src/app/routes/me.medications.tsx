import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/medications')({
  component: function MeMedicationsRoute() {
    return <SelfProfilePage section="today" />;
  },
});
