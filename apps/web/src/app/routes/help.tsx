import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/help')({
  component: lazyRouteComponent(() => import('@src/features/guide/presentation/help/HelpPage'), 'HelpPage'),
});
