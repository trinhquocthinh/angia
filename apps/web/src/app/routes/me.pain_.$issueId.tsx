import { createFileRoute } from '@tanstack/react-router';
import { SelfProfilePage } from '@src/features/selfProfile/presentation/SelfProfilePage';

export const Route = createFileRoute('/me/pain_/$issueId')({
  component: function MePainIssueRoute() {
    const { issueId } = Route.useParams();
    return <SelfProfilePage section="pain" issueId={issueId} />;
  },
});
