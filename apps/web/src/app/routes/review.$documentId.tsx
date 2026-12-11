import { lazy, Suspense } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const ReviewPage = lazy(() =>
  import('@src/features/documents/presentation/ReviewPage').then((module) => ({
    default: module.ReviewPage,
  })),
);

export const Route = createFileRoute('/review/$documentId')({
  component: function ReviewDocumentRoute() {
    const { documentId } = Route.useParams();
    return (
      <Suspense fallback={null}>
        <ReviewPage key={documentId} documentId={documentId} />
      </Suspense>
    );
  },
});
