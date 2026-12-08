import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/support')({
  component: lazyRouteComponent(
    () => import('@src/features/guide/presentation/support/SupportPage'),
    'SupportPage',
  ),
});
