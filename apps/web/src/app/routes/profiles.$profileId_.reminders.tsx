import { createFileRoute, Navigate } from '@tanstack/react-router';

export const Route = createFileRoute('/profiles/$profileId_/reminders')({
  component: function RemindersRoute() {
    const { profileId } = Route.useParams();
    return <Navigate to="/account" search={{ profileId }} replace />;
  },
});
