import { createFileRoute, Navigate } from '@tanstack/react-router';

export const Route = createFileRoute('/my-profile_/pain/$issueId')({
  component: function SelfPainIssueRedirectRoute() {
    const { issueId } = Route.useParams();
    return <Navigate to="/me/pain/$issueId" params={{ issueId }} replace />;
  },
});
