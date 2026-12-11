import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/review/')({
  component: lazyRouteComponent(
    () => import('@src/features/documents/presentation/ReviewPage'),
    'ReviewPage',
  ),
});
