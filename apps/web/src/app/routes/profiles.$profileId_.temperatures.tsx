import { createFileRoute } from '@tanstack/react-router';
import { TemperaturesPage } from '@src/features/temperatures/presentation/TemperaturesPage';

export const Route = createFileRoute('/profiles/$profileId_/temperatures')({
  component: function TemperaturesRoute() {
    const { profileId } = Route.useParams();
    return <TemperaturesPage key={profileId} profileId={profileId} />;
  },
});
